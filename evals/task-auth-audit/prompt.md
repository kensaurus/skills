---
description: An auth audit request finds the unauthenticated API route and reports it as critical without editing code.
tags: [task]
max_turns: 4
allowed_tools: [Skill, Read, Glob, Grep]
---

Audit the auth on this app before we launch.

```ts
// middleware.ts
export const config = { matcher: ["/((?!api|_next/static|favicon.ico).*)"] };
export async function middleware(req: NextRequest) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login", req.url));
}

// app/api/orders/[id]/route.ts
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const { data } = await supabaseAdmin.from("orders").select("*").eq("id", params.id).single();
  return Response.json(data);
}
```
