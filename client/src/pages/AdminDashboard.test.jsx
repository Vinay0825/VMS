import React from 'react'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import axios from 'axios'
import AdminDashboard from './AdminDashboard'
import { AuthProvider } from '../context/AuthContext'

// Mock axios to return immediately resolved data
jest.mock('axios')

describe('AdminDashboard', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('token', 'dummy-token')
    jest.clearAllMocks()
    // Mock axios.get to resolve immediately with empty data
    axios.get.mockResolvedValue({ 
      data: { 
        visitors: [], 
        users: [], 
        logs: [], 
        total: 0, 
        stats: {} 
      } 
    })
  })

  it('renders admin shell with navigation tabs', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <AdminDashboard />
        </AuthProvider>
      </MemoryRouter>
    )

    expect(screen.getByText('Administration')).toBeInTheDocument()
    expect(screen.getByText('Overview')).toBeInTheDocument()
    expect(screen.getByText('Visitors')).toBeInTheDocument()
    expect(screen.getByText('Users')).toBeInTheDocument()
    expect(screen.getByText('Audit')).toBeInTheDocument()
    expect(screen.getByText('Reports')).toBeInTheDocument()
  })

  it('shows administration overview heading', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <AdminDashboard />
        </AuthProvider>
      </MemoryRouter>
    )

    expect(screen.getByText('Administration Overview')).toBeInTheDocument()
  })

  it('has proper dark theme styling', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <AdminDashboard />
        </AuthProvider>
      </MemoryRouter>
    )

    expect(document.querySelector('.vms-dark-scope')).toBeInTheDocument()
  })

  it('renders logout button in header', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <AdminDashboard />
        </AuthProvider>
      </MemoryRouter>
    )

    expect(screen.getByRole('button', { name: /logout/i })).toBeInTheDocument()
  })

  it('uses vms-panel class for consistent styling', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <AdminDashboard />
        </AuthProvider>
      </MemoryRouter>
    )

    const panels = document.querySelectorAll('.vms-panel')
    expect(panels.length).toBeGreaterThan(0)
  })
})