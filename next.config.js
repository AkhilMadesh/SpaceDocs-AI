/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: { unoptimized: true },
  webpack: (config, { isServer }) => {
    // Ignore native ONNX runtime bindings from @xenova/transformers
    config.module.rules.push({
      test: /\.node$/,
      use: 'ignore-loader',
    });
    if (isServer) {
      config.externals = config.externals || [];
      config.externals.push({
        'onnxruntime-node': 'commonjs onnxruntime-node',
      });
    }
    return config;
  },
};

module.exports = nextConfig;
