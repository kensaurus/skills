#!/usr/bin/env bash
# The shared shop app with a README full of the usual AI phrasing around seven facts.
. "$(dirname "${BASH_SOURCE[0]}")/../lib/shop-app.sh"
cat > README.md <<'MD'
# 🚀 Corner Shop — Unlock the Future of Commerce

In today's fast-paced digital landscape, small shops need more than a storefront — they need a partner. Corner Shop isn't just a shop template; it's a seamless, robust and scalable commerce experience that empowers teams of every size.

## ✨ Why Corner Shop?

Whether you're a solo maker or a growing team, Corner Shop leverages the power of Next.js 15, React Query and Zod to streamline your entire workflow. It's fast. It's flexible. It's yours.

- 🔒 **Robust login** — passwords are hashed with bcrypt, ensuring peace of mind
- 🛒 **Effortless checkout** — prices include tax for Germany, France and the Netherlands
- 📬 **Seamless notifications** — every member of a project gets an email

## 🏁 Getting Started

Getting started couldn't be easier! Simply set `CART_URL` and `MAIL_URL`, then run `npm run dev` and watch the magic happen.

It's worth noting that customers outside those three countries cannot check out yet — but the possibilities are endless.

Let's dive in and build something amazing together! 🎉
MD
