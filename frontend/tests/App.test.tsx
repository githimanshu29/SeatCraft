import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../src/app/App';

describe('App root smoke', () => {
  it('renders the Seatcraft wordmark', () => {
    render(<App />);
    expect(screen.getByText('Seatcraft')).toBeInTheDocument();
  });
});
