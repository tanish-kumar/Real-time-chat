const socket = io();

// UI elements
const joinBtn = document.getElementById('joinBtn');
const usernameInput = document.getElementById('username');
const roomInput = document.getElementById('room');
const messagesEl = document.getElementById('messages');
const msgForm = document.getElementById('messageForm');
const msgInput = document.getElementById('msgInput');
const usersList = document.getElementById('usersList');
const typingEl = document.getElementById('typing');

let joined = false;
let typingTimeout = null;

// join action
joinBtn.addEventListener('click', () => {
    const username = usernameInput.value || 'Anonymous';
    const room = roomInput.value || 'General';
    socket.emit('join', { username, room });
    joined = true;
});

// receive messages
socket.on('message', (msg) => {
    appendMessage(msg);
});

// room data (users list)
socket.on('roomData', ({ room, users }) => {
    usersList.innerHTML = users.map(u => `<li>${escapeHtml(u)}</li>`).join('');
});

// typing indicator
socket.on('typing', ({ user, typing }) => {
    typingEl.textContent = typing ? `${escapeHtml(user)} is typing...` : '';
});

// send message
msgForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!joined) {
        alert('Please join a room first (enter name and room, then click Join).');
        return;
    }
    const text = msgInput.value.trim();
    if (!text) return;
    socket.emit('sendMessage', text);
    msgInput.value = '';
    socket.emit('typing', false);
});

// typing events
msgInput.addEventListener('input', () => {
    if (!joined) return;
    socket.emit('typing', true);
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
        socket.emit('typing', false);
    }, 800);
});

// helper to append message
function appendMessage({ from, text, time }) {
    const div = document.createElement("div");

    let cls = "message";
    if (from === "System") cls += " system";
    else if (from === usernameInput.value) cls += " you";

    div.className = cls;

    div.innerHTML = `
      <div class="user">${from}</div>
      <div class="text">${text}</div>
    `;

    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
}


// very small escape to avoid injection
function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (s) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
}
