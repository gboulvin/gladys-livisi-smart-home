import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SHC_STATUS_WIDGET, createWidgets, refreshWidgets } from '../src/widgets.js';
import { flush, startedController } from './helpers.js';

test('the shc_status content is valid and shows the live temperature tile', async () => {
  const { controller } = await startedController();
  const widget = createWidgets(controller)[SHC_STATUS_WIDGET];
  const content = await widget.get();
  assert.deepEqual(validateWidgetContent(content), []);
  assert.ok(content.components.some((c) => c.device_feature?.endsWith(':temperature')));
});

test('unreachable devices turn the status to a warning', async () => {
  const { controller, fake } = await startedController();
  fake.onEvent({
    type: 'StateChanged',
    source: '/device/plug1',
    properties: { isReachable: false },
  });
  await flush();
  const content = await createWidgets(controller)[SHC_STATUS_WIDGET].get();
  assert.deepEqual(validateWidgetContent(content), []);
  assert.ok(content.components[0].items.some((item) => item.color === 'warning'));
});

test('the refresh button re-reads the SHC and answers a short toast', async () => {
  const { gladys, controller } = await startedController();
  const widget = createWidgets(controller)[SHC_STATUS_WIDGET];
  const content = await widget.get();
  const { action } = content.components.find((c) => c.type === 'button');
  const message = await widget.action(gladys, { actionKey: action.key, params: {} });
  assert.match(message.en, /5 device/);
  assert.ok(message.en.length <= 200);
});

test('an unknown widget action fails', async () => {
  const { gladys, controller } = await startedController();
  await assert.rejects(
    createWidgets(controller)[SHC_STATUS_WIDGET].action(gladys, { actionKey: 'nope', params: {} }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', async () => {
  const fresh = createFakeGladys();
  const { controller } = await startedController();
  const widgets = createWidgets(controller);
  refreshWidgets(fresh, widgets);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(widgets));
});
