---
type: lesson
locator: Lesson 05
series: Developer Foundations
---
# tmux 101: keep terminal tasks running

## Objective

Learn how to keep terminal tasks running in the background.

### Assumed

- Terminal user
- Browser (e.g. Chrome) user
- Programming basics
- tmux installed: `tmux -V` prints a version. On macOS, `brew install tmux`; on Linux, your package manager (`sudo apt install tmux`); on Windows, run it inside WSL.

## Client-server 101

You enter a restaurant and sit at a table. You want something to eat, but you cannot go into the kitchen and make it yourself. So you look at the menu and make a *request*. The kitchen holds all the ingredients. It waits for the request, prepares the *response*, and sends it back. You are the client; the kitchen is the server.

In networking, your web browser (Chrome, Firefox, etc.) is the client asking for data. A remote machine in a data centre is the server: it processes the request and sends data back.

The big advantage of this pattern is that the two sides are decoupled. For instance, closing the browser tab where you started a Foundry dataset build doesn’t kill the build. The build runs on a server.

## So, why care?

Your terminal is not decoupled. In a normal terminal, closing the window kills everything running inside it.

tmux (terminal multiplexer) brings the client-server pattern to your terminal:

- **tmux server:** a background process that runs your programs and holds your shells.
- **tmux client:** the terminal window on your screen, acting purely as a viewer.

Closing your terminal window only kills the viewer (the client). The tmux server keeps your programs running in the background, and you can reconnect later.

The main advantage is **persistence**. Your work survives:

- closing a terminal window by accident, or the terminal app crashing
- a dropped SSH connection to a remote machine: the program keeps running on that machine, and you reattach when you reconnect

> [!warning] What tmux does not survive
> The tmux server is still a process on the machine. A restart or shutdown, including one forced by an OS update, kills it along with everything inside it.

## Core concepts

tmux runs inside your terminal, so normal keypresses go to your shell (bash, zsh). To send a command to tmux instead, press the **prefix key** first: `Ctrl+b`. Press `Ctrl+b`, let go, then press the command key.

| Concept | Meaning | How |
| --- | --- | --- |
| **Session** | The overall workspace. It is what stays alive in the background. | `tmux new -s name` |
| **Window** | A full screen inside a session, like a browser tab. The status bar at the bottom lists your windows. | `Ctrl+b`, then `c` |
| **Pane** | A split section within a window, like splitting a browser tab into side-by-side views. | `Ctrl+b`, then `%` or `"` |
| **Move between panes** | Put your cursor in another pane. | `Ctrl+b`, then an arrow key |
| **Detach** | Disconnect from a session without killing it. | `Ctrl+b`, then `d` |
| **List sessions** | See which sessions are running, and their names. | `tmux ls` |
| **Attach** | Reconnect to a running session. | `tmux attach -t name` |

Every `Ctrl+b` shortcut also has a typed form: press `Ctrl+b`, then `:`, and type the command (for example, `split-window -h`). The steps below list both.

## Hands on

**Goal:** Build a multi-window, multi-pane tmux session, then prove it keeps running after you close the terminal.

### 1. Create a named session

- `tmux new -s work`
- This is your **session**: the workspace that lives in the background.

### 2. Start something that keeps running

- `while true; do date; sleep 1; done`
- The time prints once a second. You will use it later to check whether the session kept running while you were away.

### 3. Split into left and right

- `Ctrl+b`, then `%`
- You now have two **panes**. Your cursor is in the new one on the right, and the clock keeps ticking on the left.
- *Alternative:* `Ctrl+b`, then `:`, and type `split-window -h`

### 4. Split the right pane into top and bottom

- `Ctrl+b`, then `"`
- Three panes. Your layout is complete.
- Try `Ctrl+b`, then an arrow key, to move between panes.
- *Alternative:* `Ctrl+b`, then `:`, and type `split-window -v`

### 5. Create a second window

- `Ctrl+b`, then `c`
- A fresh full screen, like opening a new browser tab inside your session. The status bar now shows two windows: `0` and `1`.
- *Alternative:* `Ctrl+b`, then `:`, and type `new-window`

### 6. Switch back to your first window

- `Ctrl+b`, then `p` (for previous)
- Your three-pane layout is still there.
- *Alternative:* `Ctrl+b`, then `:`, and type `select-window -t 0`

### 7. Detach from the session

- `Ctrl+b`, then `d`
- You are back in your normal terminal. The **server** keeps everything alive.
- *Alternative:* `Ctrl+b`, then `:`, and type `detach`

### 8. Close the terminal window

- Quit the terminal window completely. Wait a few seconds.
- Open a new terminal window and run `tmux ls`. You should see `work` listed.

### 9. Reattach

- `tmux attach -t work`
- Both windows, all three panes, exactly as you left them. The clock kept printing the whole time, with no gap in the timestamps.

### 10. Clean up

- `tmux kill-session -t work`
- Sessions stay alive until you end them, so close the ones you no longer need. Typing `exit` in every pane also ends the session.

## Knowledge check

1. You are running a Python program on your laptop through tmux, and your laptop loses Wi-Fi. What happens to the program?

> [!check]- Answer
> Nothing. The tmux server is a local process, so Wi-Fi is irrelevant. Your program keeps running.

2. You connect to a remote server over SSH, start a long job inside tmux, and your Wi-Fi drops. What happens to the job?

> [!check]- Answer
> It keeps running. The tmux server runs on the remote machine; only your SSH connection (the client side) dropped. SSH back in and run `tmux attach` to see it.

3. Why is the prefix key necessary?

> [!check]- Answer
> tmux runs inside your terminal alongside your shell. Without a prefix, it cannot tell its own commands apart from normal keypresses meant for bash or zsh.

4. You close your terminal without detaching first. Is your session dead?

> [!check]- Answer
> No. Closing the terminal kills the client (the viewer). The tmux server and your session keep running in the background.

5. You come back after a weekend and cannot remember what you named your session. How do you find it?

> [!check]- Answer
> Run `tmux ls`. It lists every running session by name.

6. What happens to the tmux session when your machine is switched off?

> [!check]- Answer
> It is gone. The tmux client and server both run as processes on the machine, and shutting down kills every process.
