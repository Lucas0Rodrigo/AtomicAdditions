package com.lucas.atomicadditions.multiblock;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.item.context.BlockPlaceContext;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Mirror;
import net.minecraft.world.level.block.Rotation;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.level.block.state.properties.DirectionProperty;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.VoxelShape;
import net.minecraft.world.level.Level;

/**
 * Bobina de Nióbio: pode ser usada no lugar da Supercharged Coil
 * dentro do AMR e reduz a energia gasta por receita quando a Porta
 * dela está recebendo energia.
 *
 * Como a bobina do Mekanism, ela gira para que a base (com a conexão)
 * fique encostada no bloco em que o jogador clicou.
 */
public class NiobiumCoilBlock extends Block {

    public static final DirectionProperty FACING =
            BlockStateProperties.FACING;

    private static final VoxelShape SHAPE_Y =
            Block.box(4.0D, 0.0D, 4.0D, 12.0D, 16.0D, 12.0D);

    private static final VoxelShape SHAPE_X =
            Block.box(0.0D, 4.0D, 4.0D, 16.0D, 12.0D, 12.0D);

    private static final VoxelShape SHAPE_Z =
            Block.box(4.0D, 4.0D, 0.0D, 12.0D, 12.0D, 16.0D);

    public NiobiumCoilBlock(
            BlockBehaviour.Properties properties
    ) {
        super(properties);

        registerDefaultState(
                stateDefinition.any().setValue(FACING, Direction.UP)
        );
    }

    @Override
    protected void createBlockStateDefinition(
            StateDefinition.Builder<Block, BlockState> builder
    ) {
        builder.add(FACING);
    }

    @Override
    public BlockState getStateForPlacement(
            BlockPlaceContext context
    ) {
        return defaultBlockState().setValue(
                FACING,
                context.getClickedFace()
        );
    }

    /**
     * Igual à Supercharged Coil do Mekanism: ao ser quebrada, a estrutura
     * precisa ser revalidada. A bobina fica logo atrás de uma Porta, então
     * basta avisar o AMR a que essa Porta pertence.
     */
    @Override
    public void onRemove(
            BlockState state,
            Level level,
            BlockPos pos,
            BlockState newState,
            boolean isMoving
    ) {
        if (!level.isClientSide() && !state.is(newState.getBlock())) {
            for (Direction direction : Direction.values()) {
                if (level.getBlockEntity(pos.relative(direction))
                        instanceof AtomicPortBlockEntity port) {

                    AtomicMultiblockData data = port.getMultiblock();

                    if (data != null) {
                        data.recheckStructure = true;
                    }
                }
            }
        }

        super.onRemove(state, level, pos, newState, isMoving);
    }

    @Override
    public BlockState rotate(
            BlockState state,
            Rotation rotation
    ) {
        return state.setValue(
                FACING,
                rotation.rotate(state.getValue(FACING))
        );
    }

    @Override
    public BlockState mirror(
            BlockState state,
            Mirror mirror
    ) {
        return state.rotate(
                mirror.getRotation(state.getValue(FACING))
        );
    }

    @Override
    public VoxelShape getShape(
            BlockState state,
            BlockGetter level,
            BlockPos pos,
            CollisionContext context
    ) {
        return switch (state.getValue(FACING).getAxis()) {
            case X -> SHAPE_X;
            case Z -> SHAPE_Z;
            default -> SHAPE_Y;
        };
    }
}
