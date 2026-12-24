"use client"

import { TriangleAlertIcon, RefreshCwIcon } from "lucide-react"

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/shared/components/ui/alert"
import { Button } from "@/shared/components/ui/button"

type ErrorBannerProps = {
  title: string
  message: string
  onRetry?: () => void
}

export function ErrorBanner({ title, message, onRetry }: ErrorBannerProps) {
  return (
    <Alert variant="destructive">
      <TriangleAlertIcon />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <p>{message}</p>
        {onRetry ? (
          <Button
            variant="outline"
            size="sm"
            className="mt-2"
            onPress={onRetry}
          >
            <RefreshCwIcon />
            Cuba lagi
          </Button>
        ) : null}
      </AlertDescription>
    </Alert>
  )
}
