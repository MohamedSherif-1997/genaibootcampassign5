import { getRepository, getFileContent, searchDocs } from './server.js';

const args = process.argv.slice(2);
const command = args[0] || '--help';

function printHelp() {
  console.log('Usage: node client.js [--test-all | --test-github | --test-docs | --help]');
  console.log('  --test-all     Run all tool checks');
  console.log('  --test-github  Run GitHub repository + file content tests');
  console.log('  --test-docs    Run documentation search test');
  console.log('  --help         Show this help message');
}

async function runGitHubTests() {
  console.log('> Running GitHub tool tests...');

  const repoResult = await getRepository();
  console.log('\n=== get_repository ===');
  console.log(repoResult);

  const fileResult = await getFileContent('README.md');
  console.log('\n=== get_file_content (README.md) ===');
  console.log(fileResult.slice(0, 1200));
}

async function runDocsTest() {
  console.log('> Running documentation search test...');
  const query = 'GitHub';
  const docsResult = await searchDocs(query);
  console.log(`\n=== search_docs (${query}) ===`);
  console.log(docsResult);
}

async function runAllTests() {
  await runGitHubTests();
  await runDocsTest();
}

if (command === '--help') {
  printHelp();
} else if (command === '--test-all') {
  runAllTests().catch((error) => {
    console.error('Error running tests:', error?.message ?? error);
    process.exit(1);
  });
} else if (command === '--test-github') {
  runGitHubTests().catch((error) => {
    console.error('Error running GitHub tests:', error?.message ?? error);
    process.exit(1);
  });
} else if (command === '--test-docs') {
  runDocsTest().catch((error) => {
    console.error('Error running docs test:', error?.message ?? error);
    process.exit(1);
  });
} else {
  console.error(`Unknown command: ${command}`);
  printHelp();
  process.exit(1);
}
