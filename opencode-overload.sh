#!/usr/bin/env bash
# =============================================================================
# launch-15-builds.sh
# Launches 15 OpenCode CLI instances in parallel, each building
# a full-stack home project management webapp in its own directory.
# =============================================================================

set -euo pipefail

NUM_INSTANCES=15
BASE_DIR="$HOME/ai-testing"
LOG_DIR="$BASE_DIR/logs"

# --- Colors for output ---
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${CYAN}=========================================${NC}"
echo -e "${CYAN}  Launching ${NUM_INSTANCES} OpenCode Build Instances${NC}"
echo -e "${CYAN}=========================================${NC}"

# --- Create base directories ---
mkdir -p "$BASE_DIR"
mkdir -p "$LOG_DIR"

# --- The prompt template ---
build_prompt() {
  local INSTANCE_NUM=$1
  # Using a standard heredoc; we'll substitute the placeholder via sed later
  cat <<PROMPT_EOF
You are building a full-stack home project management web application. This is instance INSTANCE_NUM_PLACEHOLDER of a parallel build test.

## Project Setup
- Create the project in the current directory (which is already ai-testing/reasoning-test-INSTANCE_NUM_PLACEHOLDER/)
- Use React (with Vite) for the frontend
- Use Node.js/Express for the backend API
- Use SQLite (via better-sqlite3) for the database
- Use a monorepo structure: /client and /server directories

## Core Features to Build
### 1. PIN Login System
- 4-6 digit PIN, hashed with bcrypt, JWT tokens, localStorage session.

### 2. Database Schema & Seeding
- Tables: users, projects, tasks, comments, activity_log.
- Seed with 4 users (Mom:1234, Dad:5678, Teen:1111, Kid:2222), 6 projects, 20 tasks.

### 3. Dashboard, Kanban, Task Details, & Project List
- Implement full CRUD, drag-and-drop Kanban, and activity feeds.

### 4. UI/UX
- Tailwind CSS, responsive, color-coded priorities, avatars.

## Verification Phase (30 Rounds)
Perform 30 rounds of verification:
1. Server starts
2. Seed data loads
3. PIN login works
4. Dashboard/Kanban render correctly
5. Task/Project CRUD works
6. No console errors

If any tool fails, retry up to 15 times. Summarize bugs found at the end.
PROMPT_EOF
}

# --- Launch function ---
launch_instance() {
  local i=$1
  local PROJECT_DIR="$BASE_DIR/reasoning-test-$i"
  local LOG_FILE="$LOG_DIR/instance-$i.log"
  local PID_FILE="$LOG_DIR/instance-$i.pid"

  mkdir -p "$PROJECT_DIR"

  # Build the prompt and replace placeholder
  local PROMPT
  PROMPT=$(build_prompt "$i" | sed "s/INSTANCE_NUM_PLACEHOLDER/$i/g")

  echo -e "${GREEN}[Instance $i]${NC} Launching in ${PROJECT_DIR}..."
  
  cd "$PROJECT_DIR"

  # --- OpenCode Execution ---
  # Note: OpenCode typically uses a 'chat' or direct command. 
  # We use --yes or --non-interactive equivalents if available to prevent stalling.
  # We wrap in nohup to ensure it survives the shell closing.
  
  nohup opencode "$PROMPT" --non-interactive > "$LOG_FILE" 2>&1 &
  
  local PID=$!
  echo "$PID" > "$PID_FILE"
  echo -e "${GREEN}[Instance $i]${NC} Started with PID: ${PID}. Logging to ${LOG_FILE}"
}

# --- Main execution ---
echo ""
echo -e "${YELLOW}Base directory: ${BASE_DIR}${NC}"
echo -e "${YELLOW}Log directory:  ${LOG_DIR}${NC}"
echo ""

for i in $(seq 1 $NUM_INSTANCES); do
  launch_instance "$i"
  # Small stagger to prevent rate-limiting or CPU spikes during initialization
  sleep 2
done

echo ""
echo -e "${CYAN}=========================================${NC}"
echo -e "${CYAN}  All ${NUM_INSTANCES} instances launched!${NC}"
echo -e "${CYAN}=========================================${NC}"
echo ""
echo -e "${YELLOW}Useful commands:${NC}"
echo -e "  ${GREEN}# Watch all logs:${NC} tail -f $LOG_DIR/instance-*.log"
echo -e "  ${GREEN}# Kill all:${NC} pkill -F $LOG_DIR/instance-*.pid"