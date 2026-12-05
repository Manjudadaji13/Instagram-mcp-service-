import express from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

const app = express();
app.use(express.json());

function createIgServer() {
  const server = new McpServer({
    name: "instagram-mcp-server",
    version: "1.0.0",
  });

  server.tool(
    "get_ig_profile",
    "Instagram Business/Creator account ki profile details lata hai",
    {},
    async () => {
      const igUserId = process.env.IG_USER_ID;
      const accessToken = process.env.IG_ACCESS_TOKEN;

      if (!igUserId || !accessToken) {
        return {
          content: [
            {
              type: "text",
              text: "Error: Environment variables me IG_USER_ID aur IG_ACCESS_TOKEN set karein.",
            },
          ],
          isError: true,
        };
      }

      const url = new URL(`https://graph.facebook.com/v21.0/${igUserId}`);
      url.searchParams.set(
        "fields",
        "id,username,name,account_type,media_count,followers_count"
      );
      url.searchParams.set("access_token", accessToken);

      const res = await fetch(url.toString());
      const data = await res.json();

      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    }
  );

  server.tool(
    "get_recent_media",
    "Recent Instagram posts ya reels ki list lata hai",
    {
      limit: z.number().min(1).max(25).default(5).describe("Kitni posts dekhni hain"),
    },
    async ({ limit }) => {
      const igUserId = process.env.IG_USER_ID;
      const accessToken = process.env.IG_ACCESS_TOKEN;

      if (!igUserId || !accessToken) {
        return {
          content: [
            {
              type: "text",
              text: "Error: Environment variables me IG_USER_ID aur IG_ACCESS_TOKEN set karein.",
            },
          ],
          isError: true,
        };
      }

      const url = new URL(`https://graph.facebook.com/v21.0/${igUserId}/media`);
      url.searchParams.set("fields", "id,caption,media_type,permalink,timestamp");
      url.searchParams.set("limit", String(limit));
      url.searchParams.set("access_token", accessToken);

      const res = await fetch(url.toString());
      const data = await res.json();

      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    }
  );

  return server;
}

app.post("/mcp", async (req, res) => {
  try {
    const server = createIgServer();
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    res.on("close", () => {
      transport.close();
      server.close();
    });

    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) {
      res.status(500).json({ error: "MCP server error" });
    }
  }
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
    
