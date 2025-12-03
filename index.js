// index.js
const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// serve static files from public
app.use(express.static(path.join(__dirname, 'public')));

const users = {}; // socketId -> {username, room}
const rooms = {}; // room -> Set of usernames (optional)

// basic socket.io handlers
io.on('connection', (socket) => {
  console.log('New socket connected:', socket.id);

  // join with username and room
  socket.on('join', ({ username, room }) => {
    username = (username || 'Anonymous').trim().slice(0, 20);
    room = (room || 'General').trim().slice(0, 30);

    users[socket.id] = { username, room };
    if (!rooms[room]) rooms[room] = new Set();
    rooms[room].add(username);

    socket.join(room);

    // welcome to the user
    socket.emit('message', {
      from: 'System',
      text: `Welcome ${username}!`,
      time: new Date().toISOString()
    });

    // broadcast to room that someone joined
    socket.to(room).emit('message', {
      from: 'System',
      text: `${username} joined the chat.`,
      time: new Date().toISOString()
    });

    // update user list for room
    io.in(room).emit('roomData', {
      room,
      users: Array.from(rooms[room])
    });
  });

  // receive chat message
  socket.on('sendMessage', (text) => {
    const u = users[socket.id];
    if (!u) return;
    const msg = {
      from: u.username,
      text: text,
      time: new Date().toISOString()
    };
    io.in(u.room).emit('message', msg);
  });

  // typing indicator
  socket.on('typing', (isTyping) => {
    const u = users[socket.id];
    if (!u) return;
    socket.to(u.room).emit('typing', { user: u.username, typing: !!isTyping });
  });

  // disconnect
  socket.on('disconnect', () => {
    const u = users[socket.id];
    if (!u) return;
    const { username, room } = u;

    // remove from structures
    rooms[room].delete(username);
    if (rooms[room].size === 0) delete rooms[room];
    delete users[socket.id];

    // notify room
    socket.to(room).emit('message', {
      from: 'System',
      text: `${username} left the chat.`,
      time: new Date().toISOString()
    });

    io.in(room).emit('roomData', {
      room,
      users: rooms[room] ? Array.from(rooms[room]) : []
    });

    console.log('Socket disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Server running on port', PORT));
