import { RequestSpec } from '../../types/request';
import { EnvironmentEntity } from '../../types/environment';

export type SnippetLanguage =
  | 'curl'
  | 'python'
  | 'node'
  | 'rust'
  | 'go'
  | 'java'
  | 'c'
  | 'cpp'
  | 'csharp'
  | 'php';

export const SNIPPET_LANGUAGES: { id: SnippetLanguage; label: string }[] = [
  { id: 'curl', label: 'cURL' },
  { id: 'python', label: 'Python' },
  { id: 'node', label: 'Node.js' },
  { id: 'rust', label: 'Rust' },
  { id: 'go', label: 'Go' },
  { id: 'java', label: 'Java' },
  { id: 'c', label: 'C' },
  { id: 'cpp', label: 'C++' },
  { id: 'csharp', label: 'C#' },
  { id: 'php', label: 'PHP' },
];

export interface ResolvedRequest {
  method: string;
  url: string;
  headers: { key: string; value: string }[];
  body: string | null;
}

const subst = (s: string, vars: Record<string, string>) =>
  s.replace(/\{\{([^{}]+)\}\}/g, (whole, key: string) => vars[key.trim()] ?? whole);

const encode = (s: string) => encodeURIComponent(s);

/**
 * Mirror the Rust engine's request resolution (base URL join, {{vars}},
 * enabled params, auth, body) so exported snippets match what Parallax
 * actually sends. Dynamic vars ($guid etc.) are left as-is.
 */
export function resolveRequestForExport(
  spec: RequestSpec,
  env: EnvironmentEntity | null
): ResolvedRequest {
  const vars: Record<string, string> = {};
  (env?.variables ?? []).forEach((v) => {
    if (v.enabled) vars[v.key] = v.value;
  });
  if (env?.base_url) {
    vars.baseUrl = vars.baseUrl ?? env.base_url;
    vars.base_url = vars.base_url ?? env.base_url;
  }
  Object.assign(vars, spec.variables);

  let url = subst(spec.url.trim(), vars);
  if (!/^https?:\/\//i.test(url) && env?.base_url?.trim()) {
    const base = subst(env.base_url.trim(), vars).replace(/\/+$/, '');
    url = url ? (url.startsWith('/') ? base + url : `${base}/${url}`) : base;
  }

  const pairs: [string, string][] = spec.params
    .filter((p) => p.enabled && p.key.trim())
    .map((p) => [subst(p.key, vars), subst(p.value, vars)]);
  if (spec.auth.type === 'api_key' && spec.auth.location === 'query' && spec.auth.key.trim()) {
    pairs.push([subst(spec.auth.key, vars), subst(spec.auth.value, vars)]);
  }
  if (pairs.length > 0) {
    const query = pairs.map(([k, v]) => `${encode(k)}=${encode(v)}`).join('&');
    url += (url.includes('?') ? '&' : '?') + query;
  }

  const headers: { key: string; value: string }[] = spec.headers
    .filter((h) => h.enabled && h.key.trim())
    .map((h) => ({ key: h.key.trim(), value: subst(h.value, vars) }));

  switch (spec.auth.type) {
    case 'bearer': {
      const token = subst(spec.auth.token, vars).trim();
      if (token) headers.push({ key: 'Authorization', value: `Bearer ${token}` });
      break;
    }
    case 'basic': {
      const u = subst(spec.auth.username, vars);
      const p = subst(spec.auth.password, vars);
      if (u || p) headers.push({ key: 'Authorization', value: `Basic ${btoa(`${u}:${p}`)}` });
      break;
    }
    case 'api_key':
      if (spec.auth.location !== 'query' && spec.auth.key.trim()) {
        headers.push({ key: subst(spec.auth.key, vars).trim(), value: subst(spec.auth.value, vars) });
      }
      break;
    default:
      break;
  }

  let body: string | null = null;
  if (spec.body.mode === 'raw' && spec.body.content.trim()) {
    body = subst(spec.body.content, vars);
    if (!headers.some((h) => h.key.toLowerCase() === 'content-type')) {
      headers.push({
        key: 'Content-Type',
        value: spec.body.content_type.trim() || 'application/json',
      });
    }
  }

  return { method: spec.method.toUpperCase(), url, headers, body };
}

/* ------------------------------------------------- per-language escaping */

/** Escape into a double-quoted string literal (C-family, Java, Go, JS…). */
const dq = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r/g, '\\r').replace(/\n/g, '\\n').replace(/\t/g, '\\t');

/** Escape into a POSIX single-quoted shell string. */
const shq = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;

/** Escape into a PHP single-quoted string. */
const phq = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

/* ---------------------------------------------------------- generators */

const genCurl = (r: ResolvedRequest) => {
  const lines = [`curl -X ${r.method} ${shq(r.url)}`];
  r.headers.forEach((h) => lines.push(`  -H ${shq(`${h.key}: ${h.value}`)}`));
  if (r.body !== null) lines.push(`  --data ${shq(r.body)}`);
  return lines.join(' \\\n');
};

const genPython = (r: ResolvedRequest) => {
  const headers = r.headers.map((h) => `    "${dq(h.key)}": "${dq(h.value)}",`).join('\n');
  return `import requests

url = "${dq(r.url)}"
headers = {
${headers || '    # no headers'}
}
${r.body !== null ? `payload = """${r.body.replace(/\\/g, '\\\\').replace(/"""/g, '\\"\\"\\"')}"""\n` : ''}
response = requests.request("${r.method}", url, headers=headers${r.body !== null ? ', data=payload.encode("utf-8")' : ''})
print(response.status_code)
print(response.text)`;
};

const genNode = (r: ResolvedRequest) => {
  const headers = r.headers.map((h) => `    "${dq(h.key)}": "${dq(h.value)}",`).join('\n');
  return `const response = await fetch("${dq(r.url)}", {
  method: "${r.method}",
  headers: {
${headers || '    // no headers'}
  },${r.body !== null ? `\n  body: ${JSON.stringify(r.body)},` : ''}
});

console.log(response.status);
console.log(await response.text());`;
};

const genRust = (r: ResolvedRequest) => {
  const headers = r.headers
    .map((h) => `        .header("${dq(h.key)}", "${dq(h.value)}")`)
    .join('\n');
  return `// [dependencies]
// reqwest = "0.11"
// tokio = { version = "1", features = ["full"] }

#[tokio::main]
async fn main() -> Result<(), reqwest::Error> {
    let client = reqwest::Client::new();
    let response = client
        .request("${r.method}".parse().unwrap(), "${dq(r.url)}")
${headers}${r.body !== null ? `\n        .body(r#"${r.body.replace(/"#/g, '"\\#')}"#.to_string())` : ''}
        .send()
        .await?;

    println!("{}", response.status());
    println!("{}", response.text().await?);
    Ok(())
}`;
};

const genGo = (r: ResolvedRequest) => {
  const headers = r.headers
    .map((h) => `\treq.Header.Set("${dq(h.key)}", "${dq(h.value)}")`)
    .join('\n');
  return `package main

import (
	"fmt"
	"io"
	"net/http"${r.body !== null ? '\n\t"strings"' : ''}
)

func main() {
	req, err := http.NewRequest("${r.method}", "${dq(r.url)}", ${
    r.body !== null ? `strings.NewReader("${dq(r.body)}")` : 'nil'
  })
	if err != nil {
		panic(err)
	}
${headers}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		panic(err)
	}
	defer resp.Body.Close()

	data, _ := io.ReadAll(resp.Body)
	fmt.Println(resp.Status)
	fmt.Println(string(data))
}`;
};

const genJava = (r: ResolvedRequest) => {
  const headers = r.headers
    .map((h) => `        .header("${dq(h.key)}", "${dq(h.value)}")`)
    .join('\n');
  return `import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

public class Main {
    public static void main(String[] args) throws Exception {
        HttpClient client = HttpClient.newHttpClient();
        HttpRequest request = HttpRequest.newBuilder()
        .uri(URI.create("${dq(r.url)}"))
${headers}
        .method("${r.method}", ${
    r.body !== null
      ? `HttpRequest.BodyPublishers.ofString("${dq(r.body)}")`
      : 'HttpRequest.BodyPublishers.noBody()'
  })
        .build();

        HttpResponse<String> response =
            client.send(request, HttpResponse.BodyHandlers.ofString());
        System.out.println(response.statusCode());
        System.out.println(response.body());
    }
}`;
};

const genC = (r: ResolvedRequest) => {
  const headers = r.headers
    .map((h) => `    headers = curl_slist_append(headers, "${dq(`${h.key}: ${h.value}`)}");`)
    .join('\n');
  return `#include <stdio.h>
#include <curl/curl.h>

int main(void) {
    CURL *curl = curl_easy_init();
    if (!curl) return 1;

    struct curl_slist *headers = NULL;
${headers || '    /* no headers */'}

    curl_easy_setopt(curl, CURLOPT_URL, "${dq(r.url)}");
    curl_easy_setopt(curl, CURLOPT_CUSTOMREQUEST, "${r.method}");
    curl_easy_setopt(curl, CURLOPT_HTTPHEADER, headers);
${r.body !== null ? `    curl_easy_setopt(curl, CURLOPT_POSTFIELDS, "${dq(r.body)}");\n` : ''}
    CURLcode res = curl_easy_perform(curl);
    if (res != CURLE_OK)
        fprintf(stderr, "request failed: %s\\n", curl_easy_strerror(res));

    curl_slist_free_all(headers);
    curl_easy_cleanup(curl);
    return res == CURLE_OK ? 0 : 1;
}`;
};

const genCpp = (r: ResolvedRequest) => {
  const headers = r.headers
    .map((h) => `    headers = curl_slist_append(headers, "${dq(`${h.key}: ${h.value}`)}");`)
    .join('\n');
  return `#include <curl/curl.h>
#include <iostream>
#include <string>

static size_t write_cb(char* data, size_t size, size_t nmemb, std::string* out) {
    out->append(data, size * nmemb);
    return size * nmemb;
}

int main() {
    CURL* curl = curl_easy_init();
    if (!curl) return 1;

    std::string body;
    struct curl_slist* headers = nullptr;
${headers || '    // no headers'}
${r.body !== null ? `    const std::string payload = "${dq(r.body)}";\n` : ''}
    curl_easy_setopt(curl, CURLOPT_URL, "${dq(r.url)}");
    curl_easy_setopt(curl, CURLOPT_CUSTOMREQUEST, "${r.method}");
    curl_easy_setopt(curl, CURLOPT_HTTPHEADER, headers);
${r.body !== null ? '    curl_easy_setopt(curl, CURLOPT_POSTFIELDS, payload.c_str());\n' : ''}    curl_easy_setopt(curl, CURLOPT_WRITEFUNCTION, write_cb);
    curl_easy_setopt(curl, CURLOPT_WRITEDATA, &body);

    CURLcode res = curl_easy_perform(curl);
    long status = 0;
    curl_easy_getinfo(curl, CURLINFO_RESPONSE_CODE, &status);
    std::cout << status << "\\n" << body << "\\n";

    curl_slist_free_all(headers);
    curl_easy_cleanup(curl);
    return res == CURLE_OK ? 0 : 1;
}`;
};

const genCSharp = (r: ResolvedRequest) => {
  const headers = r.headers
    .map((h) => `request.Headers.TryAddWithoutValidation("${dq(h.key)}", "${dq(h.value)}");`)
    .join('\n');
  const contentType =
    r.headers.find((h) => h.key.toLowerCase() === 'content-type')?.value ?? 'application/json';
  return `using System.Text;

var client = new HttpClient();
var request = new HttpRequestMessage(new HttpMethod("${r.method}"), "${dq(r.url)}");
${headers}
${
    r.body !== null
      ? `request.Content = new StringContent("${dq(r.body)}", Encoding.UTF8, "${dq(
          contentType.split(';')[0]
        )}");\n`
      : ''
  }
var response = await client.SendAsync(request);
Console.WriteLine((int)response.StatusCode);
Console.WriteLine(await response.Content.ReadAsStringAsync());`;
};

const genPhp = (r: ResolvedRequest) => {
  const headers = r.headers.map((h) => `    ${phq(`${h.key}: ${h.value}`)},`).join('\n');
  return `<?php
$ch = curl_init(${phq(r.url)});
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_CUSTOMREQUEST, '${r.method}');
curl_setopt($ch, CURLOPT_HTTPHEADER, [
${headers || '    // no headers'}
]);
${r.body !== null ? `curl_setopt($ch, CURLOPT_POSTFIELDS, ${phq(r.body)});\n` : ''}
$response = curl_exec($ch);
echo curl_getinfo($ch, CURLINFO_HTTP_CODE), "\\n";
echo $response, "\\n";
curl_close($ch);`;
};

const GENERATORS: Record<SnippetLanguage, (r: ResolvedRequest) => string> = {
  curl: genCurl,
  python: genPython,
  node: genNode,
  rust: genRust,
  go: genGo,
  java: genJava,
  c: genC,
  cpp: genCpp,
  csharp: genCSharp,
  php: genPhp,
};

export function generateSnippet(language: SnippetLanguage, resolved: ResolvedRequest): string {
  return GENERATORS[language](resolved);
}
