// Builds the scene-action and widget tables the way index.js does.
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createController } from '../src/controller.js';
import { createSceneActions } from '../src/scenes.js';
import { createWidgets } from '../src/widgets.js';

const controller = createController(createFakeGladys());
export const SCENE_ACTIONS_FOR_TEST = createSceneActions(controller);
export const WIDGETS_FOR_TEST = createWidgets(controller);
