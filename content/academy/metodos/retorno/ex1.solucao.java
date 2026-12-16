import java.util.Scanner;

public class Main {
    static int area(int largura, int altura) {
        return largura * altura;      // devolve, não imprime
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int largura = sc.nextInt();
        int altura = sc.nextInt();
        System.out.println("Área: " + area(largura, altura));
    }
}
