/*
 * Libration
 * Copyright (C) 2026 Ken McDonald
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, version 3.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.
 */
import type { IncomingMessage } from "node:http";
import { isIPv6 } from "node:net";

/**
 * Tells visitors apart by their address. A visitor can write anything into the header that proxies
 * add to, so only the part that the host's own proxies wrote is believed.
 */
export function visitorOf(
  request: Pick<IncomingMessage, "headers"> & { socket: { remoteAddress?: string } },
  proxies: number,
): string {
  const direct = request.socket.remoteAddress ?? "";
  if (proxies === 0) {
    return network(direct);
  }
  const passedOn = [request.headers["x-forwarded-for"] ?? []].flat().join(",").split(",");
  return network(passedOn[passedOn.length - proxies]?.trim() || direct);
}

/** One household has a whole /64 of IPv6 addresses, and could pass for many visitors. */
function network(address: string): string {
  const plain = address.replace(/^::ffff:(?=\d+\.)/i, "");
  if (!isIPv6(plain)) {
    return plain;
  }
  const [head = "", tail] = plain.split("::");
  const groups = head === "" ? [] : head.split(":");
  if (tail !== undefined) {
    const after = tail === "" ? 0 : tail.split(":").length;
    while (groups.length < 8 - after) {
      groups.push("0");
    }
  }
  return groups
    .slice(0, 4)
    .map((group) => parseInt(group, 16).toString(16))
    .join(":");
}
