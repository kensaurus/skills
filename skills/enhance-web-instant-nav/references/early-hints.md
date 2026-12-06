# 103 Early Hints — per platform

Emit on **HTML** only. ≤ ~5 `Link` values. Never hint per-user URLs.

```
Link: </hero.avif>; rel=preload; as=image; fetchpriority=high
Link: <https://cdn.example>; rel=preconnect
```

## Verify

```bash
curl -sv https://example.com/ 2>&1 | grep -E "< HTTP/.* 103"
```

## Node / Next custom server

```js
res.writeEarlyHints({
  link: [
    '</hero.avif>; rel=preload; as=image; fetchpriority=high',
    '<https://cdn.example>; rel=preconnect',
  ],
});
```

## CDN

- **Cloudflare:** Early Hints toggle; reads origin `Link` headers
- **Fastly:** VCL `early_hints("link: </hero.avif>; rel=preload; as=image")` in `vcl_recv`, HTTP/2 or HTTP/3 only (fastly.com/documentation/reference/http/early-hints/)
- **Nginx:** 1.29.0+ `early_hints` directive passes a proxied backend's 103 to the client (it does not generate hints); `http2_push` is not 103

103 is wasted if the LCP image is still lazy or not in HTML.
