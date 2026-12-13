---
title: "Coping Corner"
year: 2026
featured: false
maintained: true
sort_order: 9
published_order: 9
tools:
  - "TypeScript"
  - "Three.js"
  - "WebSocket"
  - "Cloudflare Workers"
  - "Durable Objects"
services:
  - "Game design"
  - "Full-Stack build"
bg: "linear-gradient(135deg,#1d242b,#3b4552 55%,#12161a)"
image: "https://raw.githubusercontent.com/firnassw/Coping-Corner/main/docs/images/hub-overview.png"
hero: "https://raw.githubusercontent.com/firnassw/Coping-Corner/main/docs/images/hub-overview.png"
gallery:
  - "https://raw.githubusercontent.com/firnassw/Coping-Corner/main/docs/images/hub-overview.png"
  - "https://raw.githubusercontent.com/firnassw/Coping-Corner/main/docs/images/detektif-tkp.png"
  - "https://raw.githubusercontent.com/firnassw/Coping-Corner/main/docs/images/game24-table.png"
  - "https://raw.githubusercontent.com/firnassw/Coping-Corner/main/docs/images/game24-phone.png"
url: "https://coping-corner.firnaswahid.workers.dev/"
intro: "Coping Corner is a game hub built for a campus research expo about second Instagram accounts, coping, and student mental health. It holds two games: Detektif Second Account, a 3D investigation game with three cases, and Kartu 24, a multiplayer card game where players buzz in from their phones. It runs online on Cloudflare and fully offline from a laptop at the expo booth."
story:
  - title: "Starting point"
    text: "Our research group needed an expo booth that people would actually stop at. A poster explains the findings, but a game makes visitors feel the topic — how a second account can hide stress."
  - title: "Idea"
    text: "Two games in one hub: a detective game where you investigate a fictional second account through a 3D crime scene, evidence lab, and interrogation, and Kartu 24, a fast multiplayer math game played together around one screen."
  - title: "Solution"
    text: "Built in TypeScript with Three.js and zero runtime dependencies. The detective game is a single HTML file under 1 MB that works offline. Kartu 24 uses a custom WebSocket server locally at the booth and Cloudflare Workers with Durable Objects online, with host token authentication and a solver that only deals solvable cards."
  - title: "Result"
    text: "Both games are live online and ready for the expo booth, with automated tests, a public repository, and auto-deploy on every push. Research findings became something visitors can play, not just read."
---
