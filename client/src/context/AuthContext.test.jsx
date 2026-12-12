import React from 'react'
import { render, screen, waitFor, act } from '@testing-library/react'
import { AuthProvider, useAuth } from './AuthContext'

// Mock axios
jest.mock('axios')

const TestComponent = () => {
  const { user, loading } = useAuth()
  if (loading) return <div>Loading...</div>
  if (!user) return <div>Not logged in</div>
  return <div>Logged in as {user.email}</div>
}

describe('AuthContext', () => {
  beforeEach(() => {
    // Clear any existing token from previous tests
    localStorage.clear()
  })

  it('initializes as not logged in when no token', async () => {
    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    )

    // Wait for loading to complete
    await waitFor(() => {
      expect(screen.getByText('Not logged in')).toBeInTheDocument()
    })
  })

  it('removes invalid token from localStorage', async () => {
    localStorage.setItem('token', 'invalid-token')

    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('Not logged in')).toBeInTheDocument()
    })
    
    expect(localStorage.getItem('token')).toBeNull()
  })

  it('exposes login and logout functions', () => {
    let authValue
    const Consumer = () => {
      authValue = useAuth()
      return null
    }

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>
    )

    expect(authValue.login).toBeDefined()
    expect(authValue.logout).toBeDefined()
    expect(authValue.getAuthHeaders).toBeDefined()
  })

  it('getAuthHeaders returns empty auth when no token', () => {
    let authValue
    const Consumer = () => {
      authValue = useAuth()
      return null
    }

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>
    )

    const headers = authValue.getAuthHeaders()
    expect(headers.Authorization).toBe('')
  })
})