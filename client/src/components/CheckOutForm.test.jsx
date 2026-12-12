import React from 'react'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import CheckOutForm from './CheckOutForm'
import axios from 'axios'

// Mock axios
jest.mock('axios')

describe('CheckOutForm', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    localStorage.clear()
  })

  it('renders check-out form', () => {
    render(<CheckOutForm />)

    expect(screen.getByText('Visitor Check-out')).toBeInTheDocument()
    expect(screen.getByLabelText(/visitor id/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /check out/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /resend qr pass/i })).toBeInTheDocument()
  })

  it('accepts visitor ID input', () => {
    render(<CheckOutForm />)

    const input = screen.getByLabelText(/visitor id/i)
    fireEvent.change(input, { target: { value: 'visitor123' } })
    
    expect(input.value).toBe('visitor123')
  })

  it('submits checkout with valid visitor ID', async () => {
    axios.post.mockResolvedValue({
      data: { visitor: { name: 'John Doe', entryTime: '2024-01-01T10:00:00Z', exitTime: '2024-01-01T11:00:00Z' } }
    })

    render(<CheckOutForm />)

    const input = screen.getByLabelText(/visitor id/i)
    fireEvent.change(input, { target: { value: 'visitor123' } })
    
    fireEvent.click(screen.getByRole('button', { name: /check out/i }))

    // In test environment, API_BASE resolves to http://localhost:5000/api
    expect(axios.post).toHaveBeenCalledWith('http://localhost:5000/api/visitors/checkout', { visitorId: 'visitor123' }, expect.any(Object))
  })

  it('shows success message after checkout', async () => {
    axios.post.mockResolvedValue({
      data: { visitor: { name: 'John Doe', entryTime: '2024-01-01T10:00:00Z', exitTime: '2024-01-01T11:00:00Z' } }
    })

    const { container } = render(<CheckOutForm />)
    
    await act(async () => {
      const input = screen.getByLabelText(/visitor id/i)
      fireEvent.change(input, { target: { value: 'visitor123' } })
      
      fireEvent.click(screen.getByRole('button', { name: /check out/i }))
    })

    await waitFor(() => {
      expect(screen.getByText(/check-out successful/i)).toBeInTheDocument()
    })
  })

  it('resends pass when button clicked', async () => {
    axios.post.mockResolvedValue({ data: {} })

    render(<CheckOutForm />)

    const input = screen.getByLabelText(/visitor id/i)
    fireEvent.change(input, { target: { value: 'visitor123' } })
    
    fireEvent.click(screen.getByRole('button', { name: /resend qr pass/i }))

    // In test environment, API_BASE resolves to http://localhost:5000/api
    expect(axios.post).toHaveBeenCalledWith('http://localhost:5000/api/visitors/resend-pass', { visitorId: 'visitor123' }, expect.any(Object))
  })

  it('shows success message after resend pass', async () => {
    axios.post.mockResolvedValue({ data: {} })

    const { container } = render(<CheckOutForm />)
    
    await act(async () => {
      const input = screen.getByLabelText(/visitor id/i)
      fireEvent.change(input, { target: { value: 'visitor123' } })
      
      fireEvent.click(screen.getByRole('button', { name: /resend qr pass/i }))
    })

    await waitFor(() => {
      expect(screen.getByText(/qr pass resent to visitor email/i)).toBeInTheDocument()
    })
  })

  it('shows error on checkout failure', async () => {
    axios.post.mockRejectedValue({ response: { data: { message: 'Visitor not found' } } })

    render(<CheckOutForm />)

    const input = screen.getByLabelText(/visitor id/i)
    fireEvent.change(input, { target: { value: 'invalid' } })
    
    fireEvent.click(screen.getByRole('button', { name: /check out/i }))

    await waitFor(() => {
      expect(screen.getByText(/visitor not found/i)).toBeInTheDocument()
    })
  })

  it('shows error on resend pass failure', async () => {
    axios.post.mockRejectedValue({ response: { data: { message: 'ID not found' } } })

    render(<CheckOutForm />)

    const input = screen.getByLabelText(/visitor id/i)
    fireEvent.change(input, { target: { value: 'invalid' } })
    
    fireEvent.click(screen.getByRole('button', { name: /resend qr pass/i }))

    await waitFor(() => {
      expect(screen.getByText(/id not found/i)).toBeInTheDocument()
    })
  })
})