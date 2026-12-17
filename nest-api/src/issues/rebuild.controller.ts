import { Public } from "@auth/public.decorator";
import { ConflictException, Controller, ForbiddenException, HttpCode, Post, Req } from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";
import { GrouperConsumerService } from "./grouper-consumer.service";

import type { Request } from "express";

const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

/**
 * `pnpm issues:rebuild` (IKN-118): replay the topic into `issue`. Destructive — it empties the
 * issues and their triage — so it is reachable from the box itself and nowhere else:
 *
 * - outside `/api`, where the vhost sends nothing to this port (`/internal` goes to the front);
 * - `@Public()` because the script carries no session, and refused unless the socket is loopback
 *   **and** no proxy forwarded the request, which is what nginx's `X-Forwarded-For` would say.
 */
@Public()
@ApiExcludeController()
@Controller("internal/issues")
export class RebuildController {
  constructor(private readonly grouper: GrouperConsumerService) {}

  @Post("rebuild")
  @HttpCode(202)
  rebuild(@Req() req: Request) {
    const forwarded = req.headers["x-forwarded-for"] !== undefined || req.headers["x-real-ip"] !== undefined;
    if (forwarded || !LOOPBACK.has(req.socket.remoteAddress ?? "")) {
      throw new ForbiddenException("issues are rebuilt from the box itself: pnpm issues:rebuild");
    }
    if (!this.grouper.enabled) {
      throw new ConflictException(
        "this host ingests on direct: issues come from the table pass, there is no topic to replay",
      );
    }
    return this.grouper.rebuild();
  }
}
