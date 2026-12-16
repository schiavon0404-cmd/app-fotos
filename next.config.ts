import { withWorkflow } from 'workflow/next';
import type { NextConfig } from 'next';
import { CABECALHOS_SEGURANCA } from './src/seguranca';

const config: NextConfig = {
  async headers() {
    return [{ source: '/:path*', headers: CABECALHOS_SEGURANCA }];
  },
};
export default withWorkflow(config);
