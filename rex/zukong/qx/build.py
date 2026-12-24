#!/usr/bin/env python3
"""把号池注入桥接模板，生成本机 QX 脚本。

号池文件只在本机使用，产物不要提交到仓库、也不要放进公开订阅。

用法：
    python3 build.py --pool /root/zks-pool-private.json --out /root/zks-qx-port/zukong-rex-bridge.js

号池格式：[[uid, 过期秒级时间戳], ...]，或 {"list": [[uid, 过期], ...]}。
"""
import argparse
import json
import sys
from pathlib import Path

TEMPLATE = Path(__file__).with_name("zukong-rex-bridge.template.js")
REPO_ROOT = Path(__file__).resolve().parents[3]


def load_pool(path: Path):
    data = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(data, dict):
        data = data.get("list")
    if not isinstance(data, list):
        raise SystemExit("号池格式不符：需要数组或 {\"list\": [...]}")
    pool = []
    for row in data:
        if not isinstance(row, list) or len(row) < 2:
            continue
        uid, expire = row[0], row[1]
        if not isinstance(uid, int) or not isinstance(expire, int):
            continue
        pool.append([uid, expire])
    if not pool:
        raise SystemExit("号池为空，未生成脚本")
    return pool


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--pool", required=True, help="号池 JSON 路径")
    parser.add_argument("--out", required=True, help="输出脚本路径")
    args = parser.parse_args()

    out = Path(args.out).resolve()
    if REPO_ROOT in out.parents:
        raise SystemExit("产物包含号池，不能写进仓库目录；请输出到仓库外")

    pool = load_pool(Path(args.pool))
    body = TEMPLATE.read_text(encoding="utf-8")
    if "__POOL_JSON__" not in body:
        raise SystemExit("模板缺少 __POOL_JSON__ 占位")
    body = body.replace("__POOL_JSON__", json.dumps(pool, separators=(",", ":")))
    out.write_text(body, encoding="utf-8")
    print(f"pool={len(pool)} bytes={len(body.encode('utf-8'))} out={out}")


if __name__ == "__main__":
    main()
