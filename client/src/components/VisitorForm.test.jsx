import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import VisitorForm from './VisitorForm'
import axios from 'axios'

// Mock axios
jest.mock('axios')

describe('VisitorForm', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    localStorage.clear()
    // Mock axios.get for hosts
    axios.get.mockResolvedValue({
      data: { hosts: [] }
    })
  })

  it('renders visitor registration form', () => {
    render(<VisitorForm />)

    expect(screen.getByText('Register New Visitor')).toBeInTheDocument()
    expect(screen.getByLabelText(/visitor name/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/phone/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/visitor email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/visit purpose/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/registered host/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /create visitor/i })).toBeInTheDocument()
  })

  it('shows no hosts available when host list is empty', () => {
    render(<VisitorForm />)

    expect(screen.getByText('No active hosts available')).toBeInTheDocument()
  })

  it('updates form fields when typed', () => {
    render(<VisitorForm />)

    const nameInput = screen.getByLabelText(/visitor name/i)
    fireEvent.change(nameInput, { target: { value: 'John Doe' } })
    
    expect(nameInput.value).toBe('John Doe')
  })

  it('submits form with valid data', async () => {
    // Mock hosts list
    axios.get.mockResolvedValue({
      data: { hosts: [{ _id: 'host123', fullName: 'Jane Smith', email: 'jane@example.com' }] }
    })
    
    axios.post.mockResolvedValue({
      data: { visitor: { id: 'visitor123' }, message: 'Visitor created successfully' }
    })

    render(<VisitorForm />)

    // Wait for hosts to load
    await waitFor(() => {
      expect(screen.getByLabelText(/registered host/i)).toBeInTheDocument()
    })

    // Select a host
    const hostSelect = screen.getByLabelText(/registered host/i)
    fireEvent.change(hostSelect, { target: { value: 'host123' } })

    // Fill other fields
    fireEvent.change(screen.getByLabelText(/visitor name/i), { target: { value: 'John Doe' } })
    fireEvent.change(screen.getByLabelText(/phone/i), { target: { value: '1234567890' } })
    fireEvent.change(screen.getByLabelText(/visitor email/i), { target: { value: 'john@example.com' } })
    fireEvent.change(screen.getByLabelText(/visit purpose/i), { target: { value: 'Meeting' } })
    
    fireEvent.click(screen.getByRole('button', { name: /create visitor/i }))

    // In test environment, API_BASE resolves to http://localhost:5000/api
    expect(axios.post).toHaveBeenCalledWith('http://localhost:5000/api/visitors', expect.objectContaining({
      name: 'John Doe',
      phone: '1234567890',
      email: 'john@example.com',
      hostId: 'host123'
    }), expect.any(Object))
  })

  it('shows success message after creation', async () => {
    // Mock hosts list
    axios.get.mockResolvedValue({
      data: { hosts: [{ _id: 'host123', fullName: 'Jane Smith', email: 'jane@example.com' }] }
    })
    
    axios.post.mockResolvedValue({
      data: { visitor: { id: 'visitor123' }, message: 'Visitor created successfully' }
    })

    render(<VisitorForm />)

    await waitFor(() => {
      expect(screen.getByLabelText(/registered host/i)).toBeInTheDocument()
    })

    const hostSelect = screen.getByLabelText(/registered host/i)
    fireEvent.change(hostSelect, { target: { value: 'host123' } })

    fireEvent.change(screen.getByLabelText(/visitor name/i), { target: { value: 'John Doe' } })
    fireEvent.change(screen.getByLabelText(/phone/i), { target: { value: '1234567890' } })
    fireEvent.change(screen.getByLabelText(/visitor email/i), { target: { value: 'john@example.com' } })
    fireEvent.change(screen.getByLabelText(/visit purpose/i), { target: { value: 'Meeting' } })
    
    fireEvent.click(screen.getByRole('button', { name: /create visitor/i }))

    await waitFor(() => {
      expect(screen.getByText(/visitor created/i)).toBeInTheDocument()
    })
  })

  it('handles form submission error', async () => {
    // Mock hosts list
    axios.get.mockResolvedValue({
      data: { hosts: [{ _id: 'host123', fullName: 'Jane Smith', email: 'jane@example.com' }] }
    })
    
    axios.post.mockRejectedValue({ response: { data: { message: 'Failed to create' } } })

    render(<VisitorForm />)

    await waitFor(() => {
      expect(screen.getByLabelText(/registered host/i)).toBeInTheDocument()
    })

    const hostSelect = screen.getByLabelText(/registered host/i)
    fireEvent.change(hostSelect, { target: { value: 'host123' } })

    fireEvent.change(screen.getByLabelText(/visitor name/i), { target: { value: 'John Doe' } })
    fireEvent.change(screen.getByLabelText(/phone/i), { target: { value: '1234567890' } })
    fireEvent.change(screen.getByLabelText(/visitor email/i), { target: { value: 'john@example.com' } })
    fireEvent.change(screen.getByLabelText(/visit purpose/i), { target: { value: 'Meeting' } })
    
    fireEvent.click(screen.getByRole('button', { name: /create visitor/i }))

    await waitFor(() => {
      expect(screen.getByText(/failed to create/i)).toBeInTheDocument()
    })
  })
})