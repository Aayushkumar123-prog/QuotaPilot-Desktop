export const languages = ["Python", "Node.js", "cURL", "PowerShell"] as const;
export type Language = (typeof languages)[number];
export const exampleFiles: Record<Language, string> = {
  Python: "first-flight.py",
  "Node.js": "first-flight.mjs",
  cURL: "first-flight.sh",
  PowerShell: "first-flight.ps1",
};
export const testMessage = "Reply with OK.";

// Only fixed aliases from the gateway and the current origin enter a script.
// Secrets and Playground text never enter generated code.
export function example(
  language: Language,
  origin: string,
  model: string,
  limit: number,
  mode: string,
  auth: boolean,
) {
  if (
    !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(origin) ||
    !/^[a-z0-9_-]{1,64}$/.test(model) ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 4096 ||
    !["demo", "live"].includes(mode)
  )
    throw Error("Invalid example parameters");
  const endpoint = origin + "/v1/chat/completions";
  const payload = {
    model,
    messages: [{ role: "user", content: testMessage }],
    max_tokens: limit,
  };
  const quoted = JSON.stringify(payload, null, 2);
  const token = "QP_GATEWAY_KEY";
  const guard = mode === "live";
  if (language === "Python") {
    return `import json
${auth || guard ? "import os\n" : ""}from urllib.request import Request, urlopen

url = "${endpoint}"
${guard ? 'if os.getenv("QP_ALLOW_LIVE") != "yes":\n    raise SystemExit("Live usage can cost money. Set QP_ALLOW_LIVE=yes to proceed.")\n' : ""}headers = {
    "Content-Type": "application/json",
    "X-QP-Mode": "${mode}",${auth ? '\n    "Authorization": "Bearer " + os.environ["' + token + '"],' : ""}
}
body = ${quoted}
request = Request(url, json.dumps(body).encode(), headers)
with urlopen(request, timeout=50) as response:
    result = json.load(response)
reply = result["choices"][0]["message"]["content"]
print(result["id"], result["provider"])
`;
  }
  if (language === "Node.js") {
    return `const url = "${endpoint}";
${guard ? 'if (process.env.QP_ALLOW_LIVE !== "yes") throw Error("Set QP_ALLOW_LIVE=yes to allow billable calls.");\n' : ""}${auth ? "if (!process.env." + token + ') throw Error("Missing ' + token + '");\n' : ""}const body = ${quoted};
const response = await fetch(url, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-QP-Mode": "${mode}",${auth ? '\n    Authorization: "Bearer " + process.env.' + token + "," : ""}
  },
  body: JSON.stringify(body),
  signal: AbortSignal.timeout(50000),
  redirect: "error"
});
if (!response.ok) throw Error("HTTP " + response.status);
const result = await response.json();
const reply = result.choices[0].message.content;
console.log(result.id, result.provider);
`;
  }
  if (language === "PowerShell") {
    return `$ErrorActionPreference = "Stop"
$url = "${endpoint}"
${guard ? 'if ($env:QP_ALLOW_LIVE -ne "yes") { throw "Set QP_ALLOW_LIVE=yes to allow billable calls." }\n' : ""}${auth ? "if (!$env:" + token + ') { throw "Missing ' + token + '" }\n' : ""}$headers = @{
  "X-QP-Mode" = "${mode}"${auth ? '\n  "Authorization" = "Bearer $env:' + token + '"' : ""}
}
$body = @'
${quoted}
'@
$result = Invoke-RestMethod -Uri $url -Method Post \`
  -Headers $headers -ContentType "application/json" \`
  -MaximumRedirection 0 -TimeoutSec 50 -Body $body
$reply = $result.choices[0].message.content
Write-Output $result.id, $result.provider
`;
  }
  return `#!/bin/sh
set -eu
${guard ? '[ "$QP_ALLOW_LIVE" = yes ] || exit 1\n' : ""}${auth ? 'test -n "$QP_GATEWAY_KEY"\nprintf "Authorization: Bearer %s\\n" "$QP_GATEWAY_KEY" | ' : ""}curl -fsS --max-time 50 --noproxy '*' \\
  -D - -o /dev/null \\
  -H 'Content-Type: application/json' \\
  -H 'X-QP-Mode: ${mode}' \\${auth ? "\n  -H @- \\" : ""}
  --data '${quoted}' \\
  '${endpoint}'
`;
}
