# -*- coding: utf-8 -*-
"""法拉第电磁感应定律虚拟仿真实验平台 · 局域网扫码服务

在电脑上运行本脚本后，会自动用浏览器打开局域网地址。
点击页面右上角「手机扫码」，用手机扫描弹出的二维码即可进入实验平台。

用法：
    python serve_lan.py                # 默认端口 8080
    python serve_lan.py 8000           # 指定端口
    python serve_lan.py --no-open      # 不自动打开浏览器

注意：首次运行时 Windows 防火墙可能弹窗，请选择「允许访问」。
"""
import os
import socket
import sys
import threading
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "docs")


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("223.5.5.5", 80))  # 仅用于查询路由出口地址，不产生实际流量
        return s.getsockname()[0]
    except OSError:
        pass
    finally:
        s.close()
    for host in (socket.gethostname(), socket.getfqdn()):
        try:
            ips = socket.gethostbyname_ex(host)[2]
        except OSError:
            continue
        for ip in ips:
            if ip and not ip.startswith("127."):
                return ip
    return "127.0.0.1"


def pick_port(preferred):
    for port in range(preferred, preferred + 20):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("0.0.0.0", port))
                return port
            except OSError:
                continue
    return preferred


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    port = int(args[0]) if args else 8080
    auto_open = "--no-open" not in sys.argv

    if not os.path.isdir(ROOT):
        print("未找到 docs 目录：%s" % ROOT)
        print("请将本脚本放在仓库根目录（与 docs 同级）后运行。")
        sys.exit(1)

    port = pick_port(port)
    url = "http://%s:%d/" % (lan_ip(), port)

    handler = partial(SimpleHTTPRequestHandler, directory=ROOT)
    httpd = ThreadingHTTPServer(("0.0.0.0", port), handler)

    print("=" * 56)
    print("  法拉第电磁感应定律虚拟仿真实验平台 · 局域网模式")
    print("=" * 56)
    print("  本机访问：http://127.0.0.1:%d/" % port)
    print("  手机访问：%s" % url)
    print()
    print("  1. 手机与电脑需连接同一 Wi-Fi / 局域网")
    print("  2. 在电脑浏览器右上角点击「手机扫码」显示二维码")
    print("  3. 用手机相机或微信扫码即可进入实验")
    print("  4. 关闭本窗口或按 Ctrl+C 停止服务")
    print("=" * 56)

    if auto_open:
        threading.Timer(0.6, webbrowser.open, args=(url,)).start()

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n服务已停止。")
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
