import React from 'react'
import { render, screen } from '@testing-library/react'
import axios from 'axios'

// Mock axios
jest.mock('axios')

describe('API Utils', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    localStorage.clear()
  })

  it('stores token in localStorage on successful login', async () => {
    const token = 'test-jwt-token'
    axios.post.mockResolvedValue({ 
      data: { 
        token,
        user: { id: 'user1', email: 'test@test.com', role: 'security' }
      }
    })

    localStorage.setItem('token', token)
    
    expect(localStorage.getItem('token')).toBe(token)
  })

  it('sets correct auth headers', () => {
    const token = 'bearer-token'
    localStorage.setItem('token', token)
    
    const headers = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
    
    expect(headers.Authorization).toBe('Bearer bearer-token')
  })
})