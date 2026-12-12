import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import QRScanner from './QRScanner'
import axios from 'axios'

// Mock axios
jest.mock('axios')

describe('QRScanner', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    localStorage.clear()
  })

  it('renders QR scanner component', () => {
    render(<QRScanner />)

    expect(screen.getByText('QR Check-in')).toBeInTheDocument()
    expect(screen.getByLabelText(/paste qr data or scan/i)).toBeInTheDocument()
  })

  it('accepts QR data input', () => {
    render(<QRScanner />)

    const input = screen.getByLabelText(/paste qr data or scan/i)
    fireEvent.change(input, { target: { value: '{"k":"test","v":"visitor123"}' } })
    
    expect(input.value).toContain('k')
  })

  it('validates empty QR data', async () => {
    render(<QRScanner />)

    const input = screen.getByLabelText(/paste qr data or scan/i)
    // Button is disabled when input is empty, so test the validation logic
    // directly by testing the component's validation message
    
    // Type some text then delete it and add spaces
    fireEvent.change(input, { target: { value: '   ' } })
    
    // Enter should trigger verify
    fireEvent.keyDown(input, { key: 'Enter' })
    
    // Should show validation error for whitespace-only input
    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })

  it('verifies valid QR data with read-only verification', async () => {
    axios.post.mockResolvedValue({
      data: { 
        valid: true,
        visitor: { 
          id: 'visitor123', 
          name: 'John Doe', 
          hostName: 'Jane Smith',
          status: 'approved' 
        } 
      }
    })

    render(<QRScanner />)

    const input = screen.getByLabelText(/paste qr data or scan/i)
    fireEvent.change(input, { target: { value: '{"k":"validpass","v":"visitor123","ts":1234567890}' } })
    
    fireEvent.click(screen.getByRole('button', { name: /verify pass/i }))

    // In test environment, API_BASE resolves to http://localhost:5000/api
    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith('http://localhost:5000/api/visitors/verify-pass', { qrData: '{"k":"validpass","v":"visitor123","ts":1234567890}' }, expect.any(Object))
    })
  })

  it('shows visitor preview after verification', async () => {
    axios.post.mockResolvedValue({
      data: { 
        valid: true,
        visitor: { 
          id: 'visitor123', 
          name: 'John Doe', 
          hostName: 'Jane Smith',
          status: 'approved' 
        } 
      }
    })

    render(<QRScanner />)

    const input = screen.getByLabelText(/paste qr data or scan/i)
    fireEvent.change(input, { target: { value: '{"k":"validpass","v":"visitor123","ts":1234567890}' } })
    
    fireEvent.click(screen.getByRole('button', { name: /verify pass/i }))

    await waitFor(() => {
      expect(screen.getByText(/visitor preview/i)).toBeInTheDocument()
    })
  })

  it('shows confirm check-in button after verification', async () => {
    axios.post.mockResolvedValue({
      data: { 
        valid: true,
        visitor: { 
          id: 'visitor123', 
          name: 'John Doe', 
          hostName: 'Jane Smith',
          status: 'approved' 
        } 
      }
    })

    render(<QRScanner />)

    const input = screen.getByLabelText(/paste qr data or scan/i)
    fireEvent.change(input, { target: { value: '{"k":"validpass","v":"visitor123","ts":1234567890}' } })
    
    fireEvent.click(screen.getByRole('button', { name: /verify pass/i }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /confirm check-in/i })).toBeInTheDocument()
    })
  })

  it('performs check-in on confirm', async () => {
    // First call: verify
    axios.post.mockResolvedValueOnce({
      data: { 
        valid: true,
        visitor: { 
          id: 'visitor123', 
          name: 'John Doe', 
          hostName: 'Jane Smith',
          status: 'approved' 
        } 
      }
    })
    // Second call: check-in
    axios.post.mockResolvedValueOnce({
      data: { visitor: { name: 'John Doe', status: 'checked-in', entryTime: '2024-01-01T10:00:00Z' } }
    })

    const mockOnSuccess = jest.fn()

    render(<QRScanner onSuccess={mockOnSuccess} />)

    const input = screen.getByLabelText(/paste qr data or scan/i)
    fireEvent.change(input, { target: { value: '{"k":"validpass","v":"visitor123","ts":1234567890}' } })
    
    fireEvent.click(screen.getByRole('button', { name: /verify pass/i }))
    
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /confirm check-in/i })).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: /confirm check-in/i }))

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith('http://localhost:5000/api/visitors/checkin', { visitorId: 'visitor123' }, expect.any(Object))
    })
  })

  it('handles check-in failure', async () => {
    axios.post.mockResolvedValue({
      data: { 
        valid: true,
        visitor: { 
          id: 'visitor123', 
          name: 'John Doe', 
          hostName: 'Jane Smith',
          status: 'approved' 
        } 
      }
    })

    axios.post.mockImplementation((url) => {
      if (url.includes('verify-pass')) {
        return Promise.resolve({ data: { valid: true, visitor: { id: 'v', name: 'Test', hostName: 'Host', status: 'approved' } } })
      }
      return Promise.reject({ response: { data: { message: 'Already checked in' } } })
    })

    render(<QRScanner />)

    const input = screen.getByLabelText(/paste qr data or scan/i)
    fireEvent.change(input, { target: { value: '{"k":"pass","v":"v","ts":123}' } })
    
    fireEvent.click(screen.getByRole('button', { name: /verify pass/i }))
    
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /confirm check-in/i })).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: /confirm check-in/i }))

    await waitFor(() => {
      expect(screen.getByText(/already checked in/i)).toBeInTheDocument()
    })
  })
})