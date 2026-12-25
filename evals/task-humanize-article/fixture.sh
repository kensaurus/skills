#!/usr/bin/env bash
# The shared shop app with a blog draft that buries what happened in paragraph three.
. "$(dirname "${BASH_SOURCE[0]}")/../lib/shop-app.sh"
mkdir -p docs
cat > docs/post-draft.md <<'MD'
# Rethinking Reliability: Our Journey Toward Seamless Payments

In today's fast-moving commerce landscape, reliability isn't just a feature — it's a promise. Customers expect experiences that are fast, frictionless and secure, and at Corner Shop we believe trust is the foundation of everything we build.

Payments are a uniquely complex domain. Between networks, devices and human behavior, there are countless moving parts that must work in harmony. Whether you're a first-time buyer or a loyal customer, every tap matters.

It was in this context that an opportunity for growth emerged. On 3 December, a customer in Lyon was charged twice for one 48 euro bag, because the Pay button stayed active while the first request was still running. A deeper analysis revealed that this pattern had affected 14 of the 2,310 orders placed in November.

Armed with these insights, we embarked on a holistic enhancement of our checkout. By leveraging idempotency keys, our server now refuses a second charge for the same order, and the Pay button turns off after the first tap. All 14 customers were refunded by 5 December.

Of course, no journey is ever truly finished. It's worth noting that paying from two browser tabs is a scenario that remains on our radar and is not covered today.

As we look to the future, one thing is clear: reliability is a team sport. Let's build it together!
MD
