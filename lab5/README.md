# Lab 5 · Evidence Platform

The eight numbered Exercises live in their own folders under exercise/. The integrated app and shared services are in exercise/_shared/. Each Exercise folder also contains its screenshot.

## Run in PowerShell

cd exercise
Copy-Item .env.example .env
npm install
npm run dev:all

Open the Vite URL printed in the terminal. The local dashboard and reels work in demo mode. MongoDB, Firebase, and Pusher require their own configuration.

## Exercises

- Exercise 0.1 — exercise/exercise-0.1-split-context/
- Exercise 0.2 — exercise/exercise-0.2-derived-pagination/
- Exercise 1.1 — exercise/exercise-1.1-vertical-reels/
- Exercise 1.2 — exercise/exercise-1.2-atomic-endorse/
- Exercise 2.1 — exercise/exercise-2.1-auth-realtime/
- Exercise 2.2 — exercise/exercise-2.2-change-stream-chat/
- Exercise 3.1 — exercise/exercise-3.1-readonly-webmcp/
- Exercise 3.2 — exercise/exercise-3.2-consent-agent-discovery/

Shared app files are in exercise/_shared/. Workspace instructions and credentials template are in exercise/.
