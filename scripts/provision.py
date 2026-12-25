#!/usr/bin/env python3
"""
幂等创建或更新 Scaleway 70 mvCPU / 128 MB Serverless Container 并触发部署。
全部敏感参数通过环境变量（GitHub Actions Secrets）注入。
"""

import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request


def require_env(name: str) -> str:
    val = os.environ.get(name, "").strip()
    if not val:
        sys.exit(f"错误：缺少必填环境变量 / GitHub Secret: {name}")
    return val


def main() -> None:
    token = require_env("SCW_SECRET_KEY")
    project_id = require_env("SCW_PROJECT_ID")
    xray_uuid = require_env("XRAY_UUID")
    xhttp_path = require_env("XHTTP_PATH")

    region = os.environ.get("REGION", "nl-ams").strip() or "nl-ams"
    ns_name = os.environ.get("NS_NAME", "xhttp-ns").strip() or "xhttp-ns"
    ct_name = os.environ.get("CT_NAME", "scaleway-xhttp").strip() or "scaleway-xhttp"
    min_scale = int(os.environ.get("MIN_SCALE", "1").strip() or "1")
    repo = require_env("REPO").lower()
    image = f"ghcr.io/{repo}:latest"

    if not xhttp_path.startswith("/"):
        xhttp_path = "/" + xhttp_path

    base = f"https://api.scaleway.com/containers/v1beta1/regions/{region}"

    def api(method: str, path: str, body=None) -> dict:
        data = json.dumps(body).encode("utf-8") if body is not None else None
        req = urllib.request.Request(
            base + path,
            data=data,
            method=method,
            headers={
                "X-Auth-Token": token,
                "Content-Type": "application/json",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            err = e.read().decode("utf-8", errors="replace")
            sys.exit(f"Scaleway API {method} {path} 失败 (HTTP {e.code}): {err}")

    # 1. 查找或创建 Namespace
    q = urllib.parse.urlencode({"project_id": project_id, "name": ns_name})
    ns_list = api("GET", f"/namespaces?{q}").get("namespaces", [])
    ns = next((x for x in ns_list if x.get("name") == ns_name), None)
    if ns is None:
        print(f"正在创建命名空间 {ns_name} ({region})...")
        ns = api("POST", "/namespaces", {"name": ns_name, "project_id": project_id})
    else:
        print(f"复用已有命名空间 {ns_name}: {ns['id']}")

    ns_id = ns["id"]
    for _ in range(30):
        cur = api("GET", f"/namespaces/{ns_id}")
        status = cur.get("status")
        if status == "ready":
            break
        if status == "error":
            sys.exit(f"命名空间创建失败: {cur.get('error_message')}")
        time.sleep(2)

    # 2. 查找或创建 / 更新 70 mvCPU / 128 MB 容器
    payload = {
        "registry_image": image,
        "cpu_limit": 70,
        "memory_limit": 128,
        "min_scale": min_scale,
        "max_scale": 1,
        "max_concurrency": 80,
        "timeout": "3600s",
        "privacy": "public",
        "protocol": "http1",
        "port": 8080,
        "sandbox": "v2",
        "scaling_option": {"concurrent_requests_threshold": 80},
        "secret_environment_variables": [
            {"key": "UUID", "value": xray_uuid},
            {"key": "XHTTP_PATH", "value": xhttp_path},
        ],
    }

    cq = urllib.parse.urlencode({"namespace_id": ns_id, "name": ct_name})
    ct_list = api("GET", f"/containers?{cq}").get("containers", [])
    ct = next((x for x in ct_list if x.get("name") == ct_name), None)

    if ct is None:
        print(f"正在创建 70 mvCPU / 128 MB 容器 {ct_name}...")
        ct = api("POST", "/containers", {"name": ct_name, "namespace_id": ns_id, **payload})
    else:
        print(f"正在更新已有容器 {ct_name} ({ct['id']}) 为 70 mvCPU / 128 MB...")
        ct = api("PATCH", f"/containers/{ct['id']}", payload)

    ct_id = ct["id"]
    domain = ct.get("domain_name", "")

    # 3. 触发部署
    print(f"正在触发部署: {ct_id}")
    api("POST", f"/containers/{ct_id}/deploy", {})

    summary_file = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary_file:
        with open(summary_file, "a", encoding="utf-8") as f:
            f.write("## Scaleway 70 mvCPU / 128 MB 容器开通完成\n\n")
            f.write(f"- **区域**: `{region}`\n")
            f.write(f"- **镜像**: `{image}`\n")
            f.write(f"- **Container ID**: `{ct_id}`\n")
            f.write(f"- **默认域名**: `https://{domain}`\n")
            f.write(
                f"- **规格**: `70 mvCPU / 128 MB` "
                f"(`min_scale={min_scale}`, `max_scale=1`, `concurrency=80`, `timeout=3600s`)\n\n"
            )
            f.write(
                "> 提示：请把上面的 `Container ID` 复制到 GitHub Secrets 的 `SCW_CONTAINER_ID`，"
                "以后推送代码会自动重部署；并把默认域名填进 Cloudflare CNAME。\n"
            )

    print(f"开通并触发部署成功! Container ID={ct_id}, Domain=https://{domain}")


if __name__ == "__main__":
    main()
