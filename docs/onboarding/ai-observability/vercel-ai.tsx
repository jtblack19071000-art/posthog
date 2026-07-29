import { OnboardingComponentsContext, createInstallation } from 'scenes/onboarding/shared/OnboardingDocsContentWrapper'

import { StepDefinition } from '../steps'

export const getVercelAISteps = (ctx: OnboardingComponentsContext): StepDefinition[] => {
    const { CodeBlock, Markdown, Blockquote, dedent, snippets } = ctx

    const NotableGenerationProperties = snippets?.NotableGenerationProperties

    return [
        {
            title: 'Install dependencies',
            badge: 'required',
            content: (
                <>
                    <Markdown>
                        Install the PostHog AI package, the Vercel AI SDK, its OpenTelemetry integration, and the
                        OpenTelemetry SDK.
                    </Markdown>

                    <CodeBlock
                        language="bash"
                        code={dedent`
                            npm install @posthog/ai @ai-sdk/openai @ai-sdk/otel ai @opentelemetry/sdk-node @opentelemetry/resources @opentelemetry/sdk-trace-base
                        `}
                    />
                </>
            ),
        },
        {
            title: 'Set up the OpenTelemetry exporter',
            badge: 'required',
            content: (
                <>
                    <Markdown>
                        Initialize the OpenTelemetry SDK with PostHog's trace exporter, start the SDK, and then register
                        the Vercel AI SDK integration. Starting the OpenTelemetry provider first ensures that the AI SDK
                        integration uses the configured tracer.
                    </Markdown>

                    <CodeBlock
                        language="typescript"
                        code={dedent`
                            import { OpenTelemetry } from '@ai-sdk/otel'
                            import { NodeSDK } from '@opentelemetry/sdk-node'
                            import { resourceFromAttributes } from '@opentelemetry/resources'
                            import { SimpleSpanProcessor } from '@opentelemetry/sdk-trace-base'
                            import { PostHogTraceExporter } from '@posthog/ai/otel'
                            import { registerTelemetry } from 'ai'

                            const sdk = new NodeSDK({
                              resource: resourceFromAttributes({
                                'service.name': 'my-app',
                              }),
                              spanProcessors: [
                                new SimpleSpanProcessor(
                                  new PostHogTraceExporter({
                                    projectToken: '<ph_project_token>',
                                    host: '<ph_client_api_host>',
                                  })
                                ),
                              ],
                            })

                            sdk.start()

                            registerTelemetry(
                              new OpenTelemetry({
                                enrichSpan: ({ runtimeContext }) => ({
                                  'posthog.distinct_id':
                                    typeof runtimeContext?.distinctId === 'string'
                                      ? runtimeContext.distinctId
                                      : undefined,
                                  '$session_id':
                                    typeof runtimeContext?.sessionId === 'string'
                                      ? runtimeContext.sessionId
                                      : undefined,
                                  'posthog.group.company':
                                    typeof runtimeContext?.groups === 'object' &&
                                    runtimeContext.groups !== null &&
                                    'company' in runtimeContext.groups &&
                                    typeof runtimeContext.groups.company === 'string'
                                      ? runtimeContext.groups.company
                                      : undefined,
                                  environment:
                                    typeof runtimeContext?.properties === 'object' &&
                                    runtimeContext.properties !== null &&
                                    'environment' in runtimeContext.properties &&
                                    typeof runtimeContext.properties.environment === 'string'
                                      ? runtimeContext.properties.environment
                                      : undefined,
                                }),
                              })
                            )
                        `}
                    />

                    <Blockquote>
                        <Markdown>
                            **Request-scoped runtimes:** `SimpleSpanProcessor` starts exporting each span as it ends.
                            This avoids relying on a batch timer that may not run after a serverless request completes.
                            It has more per-span overhead than batching. Long-running services can use
                            `PostHogSpanProcessor` with the same `projectToken` and `host` options instead.
                        </Markdown>
                    </Blockquote>

                    <Blockquote>
                        <Markdown>
                            **Vercel AI SDK versions:** This OpenTelemetry integration is the supported path for Vercel
                            AI SDK v7. The legacy PostHog `withTracing` wrapper targets the v5 and v6 provider
                            interfaces.
                        </Markdown>
                    </Blockquote>
                </>
            ),
        },
        {
            title: 'Call Vercel AI with telemetry enabled',
            badge: 'required',
            content: (
                <>
                    <Markdown>
                        Pass request data through `runtimeContext`, then select the fields that the telemetry
                        integration can receive with `telemetry.includeRuntimeContext`.
                    </Markdown>

                    <CodeBlock
                        language="typescript"
                        code={dedent`
                            import { generateText } from 'ai'
                            import { openai } from '@ai-sdk/openai'

                            const result = await generateText({
                              model: openai(process.env.OPENAI_MODEL!),
                              prompt: 'Tell me a fun fact about hedgehogs.',
                              runtimeContext: {
                                distinctId: 'user_123',
                                sessionId: 'session_123',
                                groups: {
                                  company: 'company_123',
                                },
                                properties: {
                                  environment: 'production',
                                },
                              },
                              telemetry: {
                                functionId: 'my-ai-function',
                                includeRuntimeContext: {
                                  distinctId: true,
                                  sessionId: true,
                                  groups: true,
                                  properties: true,
                                },
                                recordInputs: false,
                                recordOutputs: false,
                              },
                            })

                            console.log(result.text)
                        `}
                    />

                    <Blockquote>
                        <Markdown>
                            **Anonymous events:** Omit `distinctId` to capture LLM events without a known user. See our
                            docs on [anonymous vs identified
                            events](https://posthog.com/docs/data/anonymous-vs-identified-events) to learn more.
                        </Markdown>
                    </Blockquote>

                    <Blockquote>
                        <Markdown>
                            **Groups:** OpenTelemetry JavaScript attributes cannot contain the object-valued `$groups`
                            property used for native PostHog group association. The example records the group ID as the
                            filterable `posthog.group.company` custom property instead.
                        </Markdown>
                    </Blockquote>

                    <Blockquote>
                        <Markdown>
                            **Privacy:** Vercel AI SDK v7 records inputs and outputs by default. This example disables
                            both. Enable `recordInputs` or `recordOutputs` only after reviewing the data for sensitive
                            information and obtaining any required consent.
                        </Markdown>
                    </Blockquote>

                    <Markdown>
                        {dedent`
                            You can expect captured \`$ai_generation\` events to have the following properties:
                        `}
                    </Markdown>

                    {NotableGenerationProperties && <NotableGenerationProperties />}
                </>
            ),
        },
    ]
}

export const VercelAIInstallation = createInstallation(getVercelAISteps)
