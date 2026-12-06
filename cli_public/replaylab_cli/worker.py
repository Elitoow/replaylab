"""Fixed synthetic workers. This module intentionally accepts no user commands."""

import sys
import time


def main() -> int:
    if len(sys.argv) != 2:
        print("expected one fixed worker operation", file=sys.stderr)
        return 64
    operation = sys.argv[1]
    if operation == "pass":
        print("synthetic check passed")
        return 0
    if operation == "fail":
        print("synthetic controlled failure", file=sys.stderr)
        return 3
    if operation == "slow-short":
        time.sleep(0.015)
        print("synthetic variable-duration case")
        return 0
    if operation == "slow-long":
        time.sleep(0.500)
        print("synthetic variable-duration case")
        return 0
    if operation == "timeout":
        time.sleep(2.0)
        print("worker exceeded the demonstration timeout")
        return 0
    if operation == "output":
        print("synthetic output " + "x" * 256)
        return 0
    print("unknown fixed operation", file=sys.stderr)
    return 64


if __name__ == "__main__":
    raise SystemExit(main())
