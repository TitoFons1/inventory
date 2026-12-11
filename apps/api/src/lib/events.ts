import type { ServerResponse } from 'node:http';

interface Connection {
  householdId: string;
  userId: string;
  response: ServerResponse;
}

/**
 * Tiempo real por Server-Sent Events: cada cambio en un piso se anuncia a todas las pestañas
 * abiertas de ese piso, que refrescan sus datos. El evento no lleva datos (solo «algo ha
 * cambiado» y que pestaña lo hizo), asi que no hace falta filtrar permisos campo a campo.
 */
export class EventHub {
  private readonly connections = new Set<Connection>();

  constructor(private readonly maxPerHousehold = 50) {}

  count(householdId?: string): number {
    if (!householdId) return this.connections.size;
    let total = 0;
    for (const connection of this.connections) if (connection.householdId === householdId) total++;
    return total;
  }

  /** Registra la conexion; devuelve false si el piso ya tiene demasiadas abiertas. */
  add(connection: Connection): boolean {
    if (this.count(connection.householdId) >= this.maxPerHousehold) return false;
    this.connections.add(connection);
    connection.response.on('close', () => this.connections.delete(connection));
    return true;
  }

  publish(householdId: string, origin: string | null) {
    const payload = `event: changed\ndata: ${JSON.stringify({ origin })}\n\n`;
    for (const connection of this.connections) {
      if (connection.householdId === householdId) connection.response.write(payload);
    }
  }

  /** Latido para que proxies y tuneles no corten una conexion en silencio. */
  ping() {
    for (const connection of this.connections) connection.response.write(': ping\n\n');
  }

  /** Quien sale o es expulsado del piso deja de recibir sus avisos. */
  disconnect(householdId: string, userId: string) {
    for (const connection of [...this.connections]) {
      if (connection.householdId === householdId && connection.userId === userId) {
        connection.response.end();
        this.connections.delete(connection);
      }
    }
  }

  closeAll() {
    for (const connection of this.connections) connection.response.end();
    this.connections.clear();
  }
}
