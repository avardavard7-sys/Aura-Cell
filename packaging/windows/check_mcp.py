"""Build check: the MCP server Aura hands to Claude really answers.

Run with pythonw.exe on Windows, the way the dashboard runs, and write the
result to the file named in argv[1] (pythonw has no output of its own).
"""

import asyncio
import os
import sys
from pathlib import Path


async def tools() -> list[str]:
    from mcp import ClientSession, StdioServerParameters
    from mcp.client.stdio import stdio_client
    from sellbird import mcp_install

    entry = mcp_install.server_entry()
    if Path(entry["command"]).name.lower() == "pythonw.exe":
        raise RuntimeError("the server entry still points at pythonw.exe")
    params = StdioServerParameters(command=entry["command"], args=entry["args"],
                                   env={**os.environ, **entry["env"]})
    async with stdio_client(params) as (read, write):
        async with ClientSession(read, write) as session:
            await session.initialize()
            return [tool.name for tool in (await session.list_tools()).tools]


def main() -> int:
    out = Path(sys.argv[1])
    try:
        names = asyncio.run(asyncio.wait_for(tools(), timeout=90))
        if len(names) < 20:
            raise RuntimeError(f"only {len(names)} tools")
        out.write_text(f"ok {len(names)} tools via {Path(sys.executable).name}\n", encoding="utf-8")
        return 0
    except BaseException as error:  # the file is the only way to report
        out.write_text(f"FAILED {type(error).__name__}: {error}\n", encoding="utf-8")
        return 1


if __name__ == "__main__":
    sys.exit(main())
