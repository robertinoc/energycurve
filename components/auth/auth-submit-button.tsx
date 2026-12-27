"use client"

import { ArrowRight, Loader2 } from "lucide-react"
import { useFormStatus } from "react-dom"

import { Button } from "@/components/ui/button"

/** Says it is working, and takes one tap. */
export function AuthSubmitButton({
  label,
  pendingLabel,
}: {
  label: string
  pendingLabel: string
}) {
  const { pending } = useFormStatus()

  return (
    <Button
      type="submit"
      size="lg"
      disabled={pending}
      aria-busy={pending}
      className="w-full justify-between ec-gradient-bg text-white shadow-[0_8px_24px_rgba(120,60,220,0.35)]"
    >
      {pending ? pendingLabel : label}
      {pending ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
    </Button>
  )
}
