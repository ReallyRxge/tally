# Tally push

A tiny free Cloudflare Worker that sends "Rest over" to your phone when your rest ends, even when the phone is locked.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/ReallyRxge/tally/tree/main/push)

It needs no keys or settings: it makes its own keys the first time it runs. It is told your phone's push address and how long to wait, and nothing about your workout. Only the site in `SITE` may use it.
