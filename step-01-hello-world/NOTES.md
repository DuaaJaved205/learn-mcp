# Step 01 notes: Hello World: A Minimal Remote MCP Server on Cloudflare

Live server: https://learn-mcp-step-01.duaajaved205.workers.dev/mcp
Route: Semester edition 
Hours: in class _0_ · at home _5_ · total _5__

## What I built and how to run it

TODO: My server has two tools. greet says hello to a person by name, and get_time tells the current time in a timezone, UTC if none is given.

Run these commands inside `step-01-hello-world`:

| To do this | Command |
| --- | --- |
| Install the packages | `npm install` |
| Run the server on this computer | `npm run dev` |
| Check the types | `npm run typecheck` |
| Run the 7 tests | `npm test` |
| Deploy to Cloudflare | `npm run deploy` |

The tools are in `src/server.ts`, and the tests are in `test/index.test.ts`.

## My decisions

TODO: I chose a fresh server for every request. One shared server failed when many requests came at once, and a fresh server kept every request separate.
## Why each request gets its own server

`createMcpHandler` calls `createServer` for every request. When Claude tried one shared server in a temporary test, 20 calls at once gave 1 correct reply and 19 errors (HTTP 500). With a fresh server for each request, all 20 replies were correct.

## Practice

Practice: TODO (optional, from the 15 practice questions in this step's README)

## Reflection

- What I learned: I learned how to build a remote MCP server and connect it to Claude and ChatGPT. 
- What was hard, and how I got past it: TypeScript was hard for me, so I asked Claude to explain the code line by line in simple words.
- What I will learn next on my own: I will learn how to connect a database to my server.
