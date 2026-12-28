# QuotaPilot for OpenCode

Use Node 22+ and OpenCode v2. Extract at your project root. If you have an existing OpenCode config, merge the quotapilot entry under mcp.servers instead of overwriting anything. For v1 put it directly under mcp. Launch from this directory or use an absolute script path.

Set the QUOTAPILOT_KEY environment variable privately for the editor process using a dedicated gateway key from Setup. Keep it out of source control. Start QuotaPilot Desktop, then launch OpenCode and ask it to call the quotapilot tool with a question. Review permissions before using live routes. This MCP tool asks the gateway for text. Your main coding agent still needs its own model.
