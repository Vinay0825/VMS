import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Dashboard from './Dashboard'
import { AuthProvider } from '../context/AuthContext'

// Mock the sub-components
jest.mock('../components/VisitorForm', () => () => (
  <div data-testid="visitor-form">Visitor Registration Form</div>
))

jest.mock('../components/QRScanner', () => () => (
  <div data-testid="qr-scanner">QR Scanner Component</div>
))

jest.mock('../components/security/SecurityCheckIn', () => () => (
  <div data-testid="security-checkin">Security Check-in Component</div>
))

jest.mock('../components/security/SecurityCheckOut', () => () => (
  <div data-testid="security-checkout">Security Check-out Component</div>
))

jest.mock('../components/CheckOutForm', () => () => (
  <div data-testid="checkout-form">Check-out Form</div>
))

describe('Dashboard', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('renders security dashboard with navigation tabs', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <Dashboard />
        </AuthProvider>
      </MemoryRouter>
    )

    expect(screen.getByText('Security Dashboard')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /register visitor/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /check-in/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /check-out/i })).toBeInTheDocument()
  })

  it('shows overview tab by default', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <Dashboard />
        </AuthProvider>
      </MemoryRouter>
    )

    expect(screen.getByText('Security Overview')).toBeInTheDocument()
    expect(screen.getByText(/today's visitors/i)).toBeInTheDocument()
  })

  it('shows Overview navigation button', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <Dashboard />
        </AuthProvider>
      </MemoryRouter>
    )

    expect(screen.getByRole('button', { name: /security overview/i })).toBeInTheDocument()
  })

  it('switches to overview tab when clicked', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <Dashboard />
        </AuthProvider>
      </MemoryRouter>
    )

    const overviewButton = screen.getByRole('button', { name: /security overview/i })
    fireEvent.click(overviewButton)

    expect(screen.getByText('Security Overview')).toBeInTheDocument()
    expect(screen.queryByTestId('visitor-form')).not.toBeInTheDocument()
  })

  it('switches to register visitor tab when clicked', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <Dashboard />
        </AuthProvider>
      </MemoryRouter>
    )

    const registerButton = screen.getByRole('button', { name: /register visitor/i })
    fireEvent.click(registerButton)

    expect(screen.getByTestId('visitor-form')).toBeInTheDocument()
    expect(screen.queryByText('Security Overview')).not.toBeInTheDocument()
  })

  it('switches to check-in tab when clicked', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <Dashboard />
        </AuthProvider>
      </MemoryRouter>
    )

    const checkInButton = screen.getByRole('button', { name: /check-in/i })
    fireEvent.click(checkInButton)

    expect(screen.getByTestId('security-checkin')).toBeInTheDocument()
    expect(screen.queryByTestId('visitor-form')).not.toBeInTheDocument()
  })

  it('switches to check-out tab when clicked', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <Dashboard />
        </AuthProvider>
      </MemoryRouter>
    )

    const checkOutButton = screen.getByRole('button', { name: /check-out/i })
    fireEvent.click(checkOutButton)

    expect(screen.getByTestId('security-checkout')).toBeInTheDocument()
    expect(screen.queryByTestId('security-checkin')).not.toBeInTheDocument()
  })

  it('displays unavailable state for metrics', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <Dashboard />
        </AuthProvider>
      </MemoryRouter>
    )

    expect(screen.getByText(/today's visitors/i)).toBeInTheDocument()
    expect(screen.getByText(/active passes/i)).toBeInTheDocument()
    expect(screen.getByText(/pending approvals/i)).toBeInTheDocument()
  })

  it('shows recent check-ins section', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <Dashboard />
        </AuthProvider>
      </MemoryRouter>
    )

    expect(screen.getByText('Recent Check-ins')).toBeInTheDocument()
  })

  it('shows recent check-outs section', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <Dashboard />
        </AuthProvider>
      </MemoryRouter>
    )

    expect(screen.getByText('Recent Check-outs')).toBeInTheDocument()
  })

  it('shows navigation to check-in tab', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <Dashboard />
        </AuthProvider>
      </MemoryRouter>
    )

    // Check for check-in navigation button
    expect(screen.getByRole('button', { name: /check-in/i })).toBeInTheDocument()
  })

  it('shows logout button', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <Dashboard />
        </AuthProvider>
      </MemoryRouter>
    )

    expect(screen.getByRole('button', { name: /logout/i })).toBeInTheDocument()
  })

  it('has navigation container', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <Dashboard />
        </AuthProvider>
      </MemoryRouter>
    )

    const nav = screen.getByText('Security Dashboard').closest('nav')
    expect(nav).toBeInTheDocument()
  })

  it('has main content area', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <Dashboard />
        </AuthProvider>
      </MemoryRouter>
    )

    const contentArea = document.querySelector('main.flex-1') ||
                        document.querySelector('main[overflow-y-auto]')
    expect(contentArea).toBeInTheDocument()
  })
})