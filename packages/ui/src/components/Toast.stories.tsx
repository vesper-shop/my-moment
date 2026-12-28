import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { Toaster, toast } from "./Toast";
import { Button } from "./Button";

const meta = {
  title: "UI/Toast",
  component: Toaster,
} satisfies Meta<typeof Toaster>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Error: Story = {
  args: {},
  render: () => (
    <>
      <Toaster />
      <Button onClick={() => toast.error("Location permission was denied.")}>Show</Button>
    </>
  ),
};
