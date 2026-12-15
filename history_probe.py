"""Python 3.9+ · python history_probe.py [path/to/aider/history.py]"""
import ast
import hashlib
import sys
from pathlib import Path
from urllib.request import urlopen

URL = "https://raw.githubusercontent.com/Aider-AI/aider/v0.86.1/aider/history.py"
SHA = "5c9377875d6c9268ba16ec6cfd3cc30c7d3d8c23d42ffb2a5c3bc375aefc7e79"


def load_summary():
    if len(sys.argv) > 1:
        source = Path(sys.argv[1]).read_bytes()
    else:
        with urlopen(URL, timeout=15) as response:
            source = response.read()
    if hashlib.sha256(source).hexdigest() != SHA:
        raise ValueError("Unexpected source. Use unmodified Aider v0.86.1 history.py (LF).")
    # Load only the verified class, without importing Aider's runtime dependencies.
    tree = ast.parse(source)
    tree.body = [n for n in tree.body if isinstance(n, ast.ClassDef) and n.name == "ChatSummary"]
    namespace = {}
    exec(compile(tree, "history.py", "exec"), namespace)
    return namespace["ChatSummary"]


class Counter:
    info = {"max_input_tokens": 4096}

    def token_count(self, item):
        return 5 if isinstance(item, list) else item["cost"]


def probe(summary_class, previous, last):
    chat = summary_class(Counter(), max_tokens=100)
    chat.summarize_all = lambda batch: [dict(role="user", content="summary", cost=5)]
    costs = [15] * 6 + [previous, last]
    messages = [dict(role=("user", "assistant")[i % 2], content=str(i + 1), cost=c)
                for i, c in enumerate(costs)]
    result = chat.summarize(messages)
    return [m["content"] for m in result if m["content"].isdigit()]


if __name__ == "__main__":
    summary = load_summary()
    for prev, last, expected in [(1, 48, ["7", "8"]), (1, 49, ["7", "8"]),
                                 (1, 50, []), (1, 51, []), (25, 25, ["7", "8"])]:
        kept = probe(summary, prev, last)
        print(f"last pair = {prev} + {last} | verbatim IDs = {kept}")
        if kept != expected:
            raise AssertionError((prev, last, kept, expected))
