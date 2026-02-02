import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import Home from './page'

describe('Home Page', () => {
  it('renders the loan worksheet title', () => {
    render(<Home />)
    expect(screen.getByText('Loan Worksheet')).toBeInTheDocument()
  })

  it('renders the description', () => {
    render(<Home />)
    expect(screen.getByText(/compare mortgage quotes/i)).toBeInTheDocument()
  })

  it('renders the get started button', () => {
    render(<Home />)
    expect(screen.getByRole('button', { name: /get started/i })).toBeInTheDocument()
  })
})
