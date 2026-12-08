import fs from 'fs-extra';
import os from 'node:os';
import path from 'node:path';

import { resolveRhdhVersion } from '../../lib/rhdhVersion';
import {
  completeInteractiveOptions,
  createPluginProject,
  supportedTemplateNames,
} from './command';
import { getRhdhProfile } from './rhdhProfiles';

const frontendDevDependencies = {
  '@types/react': '^18.0.0',
  '@types/react-dom': '^18.0.0',
  'react-dom': '^18.0.0',
  'react-router-dom': '^6.30.2',
};

jest.mock('../../lib/rhdhVersion', () => ({
  ...jest.requireActual('../../lib/rhdhVersion'),
  resolveRhdhVersion: jest.fn(),
}));

describe('createPluginProject', () => {
  let tmpDir: string;
  const mockResolveRhdhVersion = resolveRhdhVersion as jest.MockedFunction<
    typeof resolveRhdhVersion
  >;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'plugin-new-test-'));
    mockResolveRhdhVersion.mockResolvedValue({
      rhdhVersion: '2.2.0',
      backstageVersion: '1.57.1',
      source: 'matrix',
      packages: new Map([
        ['@backstage/backend-defaults', '0.19.0'],
        ['@backstage/backend-plugin-api', '1.12.0'],
        ['@backstage/backend-test-utils', '1.12.0'],
        ['@backstage/catalog-client', '1.16.4'],
        ['@backstage/catalog-model', '1.10.3'],
        ['@backstage/cli', '0.36.8'],
        ['@backstage/cli-common', '0.3.3'],
        ['@backstage/cli-defaults', '0.1.8'],
        ['@backstage/cli-module-build', '0.1.10'],
        ['@backstage/cli-module-test-jest', '0.1.8'],
        ['@backstage/cli-node', '0.3.6'],
        ['@backstage/config', '1.3.11'],
        ['@backstage/core-components', '0.18.16'],
        ['@backstage/core-plugin-api', '1.13.0'],
        ['@backstage/errors', '1.4.0'],
        ['@backstage/frontend-defaults', '0.5.8'],
        ['@backstage/frontend-dev-utils', '1.0.0'],
        ['@backstage/frontend-plugin-api', '1.0.0'],
        ['@backstage/frontend-test-utils', '1.0.0'],
        ['@backstage/plugin-catalog-node', '3.0.0'],
        ['@backstage/theme', '0.7.4'],
        ['@backstage/types', '1.2.2'],
        ['@backstage/ui', '0.20.0'],
      ]),
    });
  });

  afterEach(async () => {
    await fs.remove(tmpDir);
    jest.clearAllMocks();
  });

  it.each([
    [
      'frontend',
      'src/plugin.tsx',
      'createFrontendPlugin',
      frontendDevDependencies,
    ],
    ['backend', 'src/plugin.ts', 'createBackendPlugin', {}],
    [
      'catalog-processor-module',
      'src/module.ts',
      'catalogProcessingExtensionPoint',
      {},
    ],
  ])(
    'creates a %s plugin project',
    async (type, entryPoint, expectedSource, expectedReactDevDependencies) => {
      const output = path.join(tmpDir, type);

      const result = await createPluginProject({
        name: 'example-plugin',
        type,
        output,
        rhdhVersion: '2.2.0',
      });

      expect(result).toEqual({
        outputDir: output,
        rhdhVersion: '2.2.0',
        backstageVersion: '1.57.1',
      });
      expect(mockResolveRhdhVersion).toHaveBeenCalledWith('2.2.0', {
        manifestFile: undefined,
      });
      expect(
        await fs.readFile(path.join(output, entryPoint), 'utf8'),
      ).toContain(expectedSource);

      const packageJson = await fs.readJson(path.join(output, 'package.json'));
      expect(packageJson.backstage.pluginPackages).toEqual(
        type === 'catalog-processor-module' ? undefined : [packageJson.name],
      );
      expect(packageJson.devDependencies['@backstage/cli']).toBe('0.36.8');
      expect(packageJson.devDependencies).not.toHaveProperty(
        '@red-hat-developer-hub/cli',
      );
      expect(packageJson.files).toEqual(['dist']);
      expect(packageJson.scripts.start).toBe('backstage-cli package start');
      expect(packageJson.packageManager).toBe('yarn@4.18.1');
      expect(packageJson.devDependencies['@types/jest']).toBe('^30.0.0');
      expect(packageJson.devDependencies.jest).toBe('^30.5.0');
      expect(
        packageJson.devDependencies['@jest/environment-jsdom-abstract'],
      ).toBe('^30.5.0');
      expect(packageJson.devDependencies.jsdom).toBe('^27.1.0');
      expect(packageJson.devDependencies['@backstage/cli-defaults']).toBe(
        '0.1.8',
      );
      expect(packageJson.devDependencies.typescript).toBe('~5.9.0');
      expect(packageJson.resolutions['@types/express']).toBe('4.17.21');
      expect(Object.keys(packageJson.resolutions).sort()).toEqual([
        '@types/express',
      ]);
      expect(
        Object.fromEntries(
          Object.entries(packageJson.devDependencies).filter(([name]) =>
            Object.hasOwn(frontendDevDependencies, name),
          ),
        ),
      ).toEqual(expectedReactDevDependencies);
      await expect(
        fs.readFile(path.join(output, '.yarnrc.yml'), 'utf8'),
      ).resolves.toBe('nodeLinker: node-modules\n');
      await expect(
        fs.readFile(path.join(output, '.gitignore'), 'utf8'),
      ).resolves.toContain('node_modules');
      await expect(
        fs.readFile(path.join(output, '.gitignore'), 'utf8'),
      ).resolves.toContain('dist-dynamic');
      await expect(
        fs.readJson(path.join(output, 'backstage.json')),
      ).resolves.toEqual({ version: '1.57.1' });
      await expect(
        fs.readJson(path.join(output, 'tsconfig.json')),
      ).resolves.toEqual({
        extends: '@backstage/cli/config/tsconfig.json',
        include: ['src', 'dev', 'migrations'],
        compilerOptions: {
          jsx: 'react-jsx',
          outDir: 'dist-types',
          rootDir: '.',
        },
      });
      await expect(
        fs.readFile(path.join(output, 'README.md'), 'utf8'),
      ).resolves.toContain('npx @red-hat-developer-hub/cli plugin export');

      await expect(
        Promise.all(
          [
            '.eslintrc.js',
            '.yarnrc.yml',
            'README.md',
            'backstage.json',
            'package.json',
            'tsconfig.json',
            ...(type === 'frontend'
              ? [
                  'src/plugin.tsx',
                  'src/routes.ts',
                  'src/components/TodoPage/TodoPage.tsx',
                  'dev/index.tsx',
                ]
              : []),
            ...(type === 'backend' ? ['src/plugin.ts', 'src/router.ts'] : []),
            ...(type === 'catalog-processor-module' ? ['src/module.ts'] : []),
          ].map(async file => [
            file,
            await fs.readFile(path.join(output, file), 'utf8'),
          ]),
        ),
      ).resolves.toMatchSnapshot();
    },
  );

  it('rejects an unsupported plugin type', async () => {
    await expect(
      createPluginProject({
        name: 'example-plugin',
        output: path.join(tmpDir, 'module'),
        type: 'backend-plugin-module',
      }),
    ).rejects.toThrow('Plugin type must be one of');
  });

  it('accepts --template as an alternative to --type', async () => {
    const output = path.join(tmpDir, 'template-frontend');

    const result = await createPluginProject({
      name: 'example-plugin',
      template: 'frontend-plugin',
      output,
      rhdhVersion: '2.2.0',
    });

    expect(result).toEqual({
      outputDir: output,
      rhdhVersion: '2.2.0',
      backstageVersion: '1.57.1',
    });
    expect(
      await fs.readFile(path.join(output, 'src/plugin.tsx'), 'utf8'),
    ).toContain('createFrontendPlugin');
  });

  it('rejects an unsupported --template value before resolving a version', async () => {
    await expect(
      createPluginProject({
        name: 'example-plugin',
        template: 'backend-plugin-module',
        output: path.join(tmpDir, 'bad-template'),
      }),
    ).rejects.toThrow('Unsupported template');
    expect(mockResolveRhdhVersion).not.toHaveBeenCalled();
  });

  it('accepts an upstream template name passed as --type (e.g. from the interactive prompt)', async () => {
    const output = path.join(tmpDir, 'type-as-upstream-name');

    const result = await createPluginProject({
      name: 'example-plugin',
      type: 'frontend-plugin',
      output,
      rhdhVersion: '2.2.0',
    });

    expect(result.outputDir).toBe(output);
    expect(
      await fs.readFile(path.join(output, 'src/plugin.tsx'), 'utf8'),
    ).toContain('createFrontendPlugin');
  });

  it('rejects conflicting --type and --template values before resolving a version', async () => {
    await expect(
      createPluginProject({
        name: 'example-plugin',
        type: 'frontend',
        template: 'backend-plugin',
        output: path.join(tmpDir, 'conflict'),
      }),
    ).rejects.toThrow('do not match');
    expect(mockResolveRhdhVersion).not.toHaveBeenCalled();
  });

  it('accepts agreeing --type and --template values', async () => {
    const output = path.join(tmpDir, 'type-template-agree');

    const result = await createPluginProject({
      name: 'example-plugin',
      type: 'backend',
      template: 'backend-plugin',
      output,
      rhdhVersion: '2.2.0',
    });

    expect(result.outputDir).toBe(output);
  });

  it('exposes all supported template names', () => {
    expect(supportedTemplateNames).toEqual([
      'frontend-plugin',
      'backend-plugin',
      'catalog-processor-module',
    ]);
  });

  it('accepts --module-id to override the module identifier', async () => {
    const output = path.join(tmpDir, 'custom-module-id');

    await createPluginProject({
      name: 'example-plugin',
      type: 'catalog-processor-module',
      moduleId: 'my-module',
      output,
      rhdhVersion: '2.2.0',
    });

    // processorClass = upperFirst(camelCase('my-module')) + 'Processor' = 'MyModuleProcessor'
    expect(
      await fs.readFile(
        path.join(output, 'src/processor/MyModuleProcessor.ts'),
        'utf8',
      ),
    ).toContain('MyModuleProcessor');
  });

  it('rejects RHDH versions other than 2.2', async () => {
    mockResolveRhdhVersion.mockResolvedValueOnce({
      rhdhVersion: '2.0.4',
      backstageVersion: '1.52.0',
      source: 'matrix',
      packages: new Map(),
    });

    await expect(
      createPluginProject({
        name: 'example-plugin',
        type: 'frontend',
        output: path.join(tmpDir, 'unsupported'),
        rhdhVersion: '2.0.4',
      }),
    ).rejects.toThrow('supports RHDH 2.2 only');
  });

  it('selects the RHDH 2.2 upstream-template profile', () => {
    expect(getRhdhProfile('2.2.0')).toMatchObject({
      templatePackageVersion: '0.1.9',
      packageManager: 'yarn@4.18.1',
      devDependencies: {
        '@backstage/cli-defaults': '0.1.8',
        jest: '^30.5.0',
        typescript: '~5.9.0',
      },
      templateRoleOverlays: {
        'frontend-plugin': {
          devDependencies: {
            'react-dom': '^18.0.0',
            'react-router-dom': '^6.30.2',
          },
        },
      },
    });
    expect(() => getRhdhProfile('2.0.4')).toThrow('supports RHDH 2.2 only');
  });

  it('rejects an invalid name before resolving a version', async () => {
    await expect(
      createPluginProject({
        name: 'Example',
        type: 'frontend',
        output: tmpDir,
      }),
    ).rejects.toThrow('Plugin name must start');
    expect(mockResolveRhdhVersion).not.toHaveBeenCalled();
  });

  it('rejects an invalid --module-id before resolving a version', async () => {
    await expect(
      createPluginProject({
        name: 'example-plugin',
        type: 'catalog-processor-module',
        moduleId: 'InvalidID',
        output: tmpDir,
      }),
    ).rejects.toThrow('Plugin name must start');
    expect(mockResolveRhdhVersion).not.toHaveBeenCalled();
  });

  it.each([
    ['whitespace in name', 'my package', 'valid npm package name'],
    ['control character', 'pkg\x01name', 'valid npm package name'],
    ['name exceeding 214 chars', 'a'.repeat(215), '214 characters or fewer'],
    ['invalid characters', 'My_Package!', 'valid npm package name'],
  ])(
    'rejects an invalid --plugin-package value (%s) before resolving a version',
    async (_label, pluginPackage, expectedError) => {
      await expect(
        createPluginProject({
          name: 'example-plugin',
          type: 'frontend',
          pluginPackage,
          output: tmpDir,
        }),
      ).rejects.toThrow(expectedError);
      expect(mockResolveRhdhVersion).not.toHaveBeenCalled();
    },
  );

  it('rejects a non-empty output directory', async () => {
    await fs.outputFile(path.join(tmpDir, 'existing'), 'content');

    await expect(
      createPluginProject({
        name: 'example',
        type: 'frontend',
        output: tmpDir,
      }),
    ).rejects.toThrow('is not empty');
    expect(mockResolveRhdhVersion).not.toHaveBeenCalled();
  });

  it('cleans an existing empty output directory after template rendering fails', async () => {
    const output = path.join(tmpDir, 'existing-empty');
    await fs.ensureDir(output);
    mockResolveRhdhVersion.mockResolvedValueOnce({
      rhdhVersion: '2.2.0',
      backstageVersion: '1.57.1',
      source: 'matrix',
      packages: new Map(),
    });

    await expect(
      createPluginProject({
        name: 'example',
        type: 'frontend',
        output,
      }),
    ).rejects.toThrow('does not contain');

    await expect(fs.readdir(output)).resolves.toEqual([]);
  });

  it('removes a newly created output directory after template rendering fails', async () => {
    const output = path.join(tmpDir, 'new-output');
    mockResolveRhdhVersion.mockResolvedValueOnce({
      rhdhVersion: '2.2.0',
      backstageVersion: '1.57.1',
      source: 'matrix',
      packages: new Map(),
    });

    await expect(
      createPluginProject({
        name: 'example',
        type: 'frontend',
        output,
      }),
    ).rejects.toThrow('does not contain');

    await expect(fs.pathExists(output)).resolves.toBe(false);
  });

  it('prompts only for missing name and plugin type', async () => {
    const prompt = jest
      .fn<Promise<string>, [string]>()
      .mockResolvedValueOnce('example-plugin')
      .mockResolvedValueOnce('frontend');

    await expect(
      completeInteractiveOptions({ rhdhVersion: '2.2.0' }, prompt),
    ).resolves.toEqual({
      name: 'example-plugin',
      type: 'frontend',
      rhdhVersion: '2.2.0',
    });
    expect(prompt).toHaveBeenCalledTimes(2);
  });

  it('skips the type prompt when --template is already set', async () => {
    const prompt = jest
      .fn<Promise<string>, [string]>()
      .mockResolvedValueOnce('example-plugin');

    await expect(
      completeInteractiveOptions(
        { template: 'backend-plugin', rhdhVersion: '2.2.0' },
        prompt,
      ),
    ).resolves.toEqual({
      name: 'example-plugin',
      type: 'backend-plugin',
      template: 'backend-plugin',
      rhdhVersion: '2.2.0',
    });
    expect(prompt).toHaveBeenCalledTimes(1);
  });
});
