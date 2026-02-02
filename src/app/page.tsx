import Link from 'next/link'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default function Home() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Loan Worksheet</CardTitle>
          <CardDescription>Compare mortgage quotes side by side</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-muted-foreground">
            Welcome to the Loan Worksheet app. Start creating and comparing mortgage quotes.
          </p>
          <Button asChild>
            <Link href="/quotes/new">Get Started</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
