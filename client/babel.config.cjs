// Babel configuration for Jest tests
module.exports = {
  presets: [
    ['@babel/preset-env', { 
      targets: { node: 'current' },
      modules: 'commonjs'
    }],
    '@babel/preset-react'
  ],
  // Transform import.meta to use global.import for Jest compatibility
  plugins: [
    // @babel/plugin-transform-runtime is not available, so we use a manual transform
  ]
}