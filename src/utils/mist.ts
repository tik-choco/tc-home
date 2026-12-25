import { configureNode } from '@tik-choco/mistseed/node';

// The page's one shared node. Room events must go through subscribeRoom:
// calling node.onEvent directly would replace mistseed's per-room delivery.
configureNode({ app: 'tc-home' });

export { acquireRoom, currentNodeId, ensureNode, subscribeRoom } from '@tik-choco/mistseed/node';
