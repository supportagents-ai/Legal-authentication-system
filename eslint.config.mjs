import nextConfig from "eslint-config-next";

const eslintConfig = [
  ...nextConfig,
  {
    ignores: [
      "dist/**",
      "build/**",
      "out/**",
      ".next/**",
      ".next-dev/**",
      "scripts/**",
    ],
  },
];

export default eslintConfig;
