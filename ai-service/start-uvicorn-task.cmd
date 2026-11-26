@echo off
cd /d "C:\Users\GouthamEppili\OneDrive - The Ksquare Group\Desktop\KSG-2\CapStone\haven-mortgage-capstone\ai-service"
set AI_CHROMA_DIR=C:/Users/GouthamEppili/AppData/Local/HavenP5/chroma
"C:\Users\GouthamEppili\.venvs\haven-ai\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000 >> "C:\Users\GouthamEppili\AppData\Local\HavenP5\uvicorn-task.log" 2>&1
