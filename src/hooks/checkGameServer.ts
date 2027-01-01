// Check the actual room route and Origin policy without opening a player session.
export function checkGameServer(endpoint: string, project: string): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const unavailable = 'Could not reach the game server. Check the room address and allowed site origin.';
    let socket: WebSocket;
    try {
      socket = new WebSocket(endpoint);
    } catch {
      reject(new Error(unavailable));
      return;
    }
    const timeout = setTimeout(() => finish('Game server timed out. Retry before launching.'), 8000);
    function finish(error?: string, pilotOnly = false) {
      clearTimeout(timeout);
      socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null;
      socket.close();
      if (error) reject(new Error(error));
      else resolve(pilotOnly);
    }
    socket.onopen = () => socket.send('caleb-life:check:v1');
    socket.onclose = socket.onerror = () => finish(unavailable);
    socket.onmessage = ({ data }) => {
      let reply;
      try { reply = JSON.parse(data); } catch { return finish(unavailable); }
      if (reply?.service !== 'caleb-life:v1') return finish('Unexpected game server version.');
      if (reply.campus !== 2) return finish('Campus versions differ. Deploy the matching room before the session.');
      if (typeof reply.pilotOnly !== 'boolean') return finish('Unknown game server access policy.');
      if (reply.ready !== true) return finish('Game server is waiting for Firebase. Check the launch setting or pilot connection.');
      if (!project || reply.project !== project) return finish('Site and game server Firebase projects differ.');
      finish(undefined, reply.pilotOnly);
    };
  });
}
