// The replies routes share: 201 with the created resource, 204 with nothing.
import type { FastifyReply } from 'fastify';
import { HttpStatus } from './http-status.ts';

export function sendCreated<Body>(reply: FastifyReply, body: Body): FastifyReply {
  return reply.code(HttpStatus.Created).send(body);
}

export function sendNoContent(reply: FastifyReply): FastifyReply {
  return reply.code(HttpStatus.NoContent).send();
}
