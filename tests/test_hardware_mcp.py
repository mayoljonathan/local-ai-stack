import asyncio, json, sys
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client

async def test():
    async with streamable_http_client(sys.argv[1]) as (reader, writer, *_):
        async with ClientSession(reader, writer) as client:
            await client.initialize()
            print([tool.name for tool in (await client.list_tools()).tools])
            status = await client.call_tool("get_ollama_status", {})
            print(status.content[0].text)
            assert not status.is_error
            runtime = json.loads(status.content[0].text)
            assert runtime["loadedModelCount"] == len(runtime["models"])
            for model in runtime["models"]:
                assert model["name"] and model["vramBytes"] >= 0
                assert model["contextTokens"] is None or model["contextTokens"] > 0
            if '--gpu' in sys.argv:
                result = await client.call_tool("get_gpu_stats", {})
                print(result.content[0].text)
                assert not result.is_error
                gpu = json.loads(result.content[0].text)
                assert 0 <= gpu["gpuPercent"] <= 100
                assert 0 <= gpu["vramUsedMiB"] <= gpu["vramTotalMiB"]
            async def read(name, args=None):
                result = await client.call_tool(name, args or {})
                print(name, result.content[0].text)
                assert not result.is_error
                return json.loads(result.content[0].text)

            installed = await read("list_models")
            assert installed["installedModelCount"] == len(installed["models"])
            system = await read("get_system_stats")
            assert system["uptimeSeconds"] >= 0
            assert 0 <= system["ramFreeBytes"] <= system["ramTotalBytes"]
            assert system["disks"] and all(0 <= d["freeBytes"] <= d["totalBytes"] for d in system["disks"])
            history = await read("get_hardware_history")
            assert history["requestedMinutes"] == 30
            assert history["summary"]["cpuPercent"]["samples"] > 0
            assert (await client.call_tool("get_hardware_history", {"minutes": 1441})).is_error
            health = await read("get_server_health")
            assert len(health["checks"]) == 6
            assert health["healthy"] and all(v == "ok" for v in health["checks"].values())

asyncio.run(test())
