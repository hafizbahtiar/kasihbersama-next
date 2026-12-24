import { Avatar, AvatarFallback } from "@/shared/components/ui/avatar"
import { cn } from "@/shared/lib/utils"

/** Their picture, or their initials. Always beside the name, so it says nothing. */
export function UserAvatar({
  name,
  avatarId,
  className,
}: {
  name: string
  avatarId: string | null
  className?: string
}) {
  const words = name.split(/\s+/)
  const initials = [words[0], ...words.slice(1).slice(-1)]
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase()

  return (
    <Avatar aria-hidden className={cn("overflow-hidden", className)}>
      <AvatarFallback className="text-[length:inherit]">
        {initials}
      </AvatarFallback>
      {avatarId ? (
        // Over the initials, which show until it is loaded, or if it is not.
        // eslint-disable-next-line @next/next/no-img-element -- small already, and only the signed-in browser may fetch it
        <img
          key={avatarId}
          src={`/avatars/${avatarId}`}
          alt=""
          className="absolute inset-0 size-full object-cover"
        />
      ) : null}
    </Avatar>
  )
}
